import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { items, type CharacterClass } from "../src/db/schema";
import {
  APTITUDE_RANK_CAP,
  emptyAptitudeRanks,
  getAptitudeEffects,
  getPotionCapacity,
} from "../src/services/aptitude-effects";
import { createTrainingDummy, simulateBattle } from "../src/services/battle";
import { applyBattleModifiers } from "../src/services/character-stats";
import { classPassives } from "../src/services/class-passives";
import { calculateEquipmentLoadout } from "../src/services/equipment-stats";
import { firstFishingCatchXp } from "../src/services/fishing-discovery";
import {
  getFishingCastProbabilities,
  resolveFishingCast,
} from "../src/services/fishing-ecology";
import { loadProductionFishingCatalog } from "../src/services/fishing-v2-catalog";
import { getAquaticCombatEffects } from "../src/services/fishing-v2-combat";
import { getLevelStartXp } from "../src/services/progression";
import { seededRandom } from "./seeded-random";

const filename = process.argv[2];
assert.ok(filename, "Supply a migrated and seeded disposable SQLite file.");
const sqlite = new Database(filename, { readonly: true, fileMustExist: true });
const db = drizzle(sqlite);
const catalog = loadProductionFishingCatalog(db);
const stock = db.select().from(items).orderBy(items.name).all();
const catalogDigest = createHash("sha256")
  .update(
    JSON.stringify({
      stock: stock.map(({ id: _id, ...item }) => item),
      ecology: catalog.ecology,
    }),
  )
  .digest("hex");
sqlite.close();
type Item = (typeof stock)[number];
const byId = new Map(stock.map((item) => [item.id, item]));
const seedBase = 0xf28000;
const replications = 120;
const fights = 800;
const habitats = catalog.ecology.habitats;
const spring = "nexaris-spring";
const sea = "spectral-sea";
const simple = "simple-fishing-rod";
const iron = "iron-hook";
const bread = "bread-ball";
const scent = "hunters-scent";
const lure = "amplified-lure";
const barbed = "barbed-hook";
const retention = "retention-hook";
const stalker = "stalker-rod";
const grapnel = "grapnel-hook";
const reinforced = "reinforced-rod";
const classes = ["melee", "ranged", "caster"] as const;
const price = (id: number) => byId.get(id)!.price ?? 0;
const sale = (id: number) => byId.get(id)!.sellPrice ?? 0;

type Build = {
  level: number;
  klass: CharacterClass;
  equipped: boolean;
  allocation: keyof typeof emptyAptitudeRanks | "unspent";
};

function loadout(build: Build, exp = getLevelStartXp(build.level)) {
  const gear: Item[] = [];
  if (build.equipped) {
    const eligible = stock.filter(
      (item) =>
        item.price !== null &&
        item.level !== null &&
        item.level <= build.level &&
        !item.fishingKey,
    );
    for (const slot of ["weapon", "armor", "accessory"]) {
      const item = eligible
        .filter(
          (row) =>
            row.type === slot &&
            (row.requiredClass === null || row.requiredClass === build.klass),
        )
        .sort((a, b) => b.level! - a.level! || b.price! - a.price!)[0];
      if (item) gear.push(item);
    }
  }
  const ranks = { ...emptyAptitudeRanks };
  if (build.allocation !== "unspent")
    ranks[build.allocation] = Math.min(build.level - 1, APTITUDE_RANK_CAP);
  const { stats, aptitudeGear } = calculateEquipmentLoadout(exp, gear);
  const effects = getAptitudeEffects(ranks, aptitudeGear);
  return {
    stats,
    effects,
    ranks,
    gear: gear.map(({ name }) => name),
    gearCost: gear.reduce((total, item) => total + (item.price ?? 0), 0),
  };
}

type Loadout = ReturnType<typeof loadout>;
function combatant(build: Build, { stats, effects }: Loadout, hp: number) {
  const { maxHp: _maxHp, ...base } = stats;
  return {
    ...base,
    hp,
    name: build.klass,
    passive: classPassives[build.klass],
    criticalChanceBonus: effects.criticalBonus,
  };
}

function fullRecovery(maxHp: number, hp: number) {
  return { healing: maxHp - Math.max(1, hp), revival: hp === 0 ? 10 : 0 };
}

function distribution(values: number[]) {
  const ordered = [...values].sort((a, b) => a - b);
  const mean =
    values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    Math.max(1, values.length - 1);
  const quantile = (q: number) =>
    ordered[Math.ceil(q * ordered.length) - 1] ?? null;
  return {
    mean,
    standardError: Math.sqrt(variance / values.length),
    p10: quantile(0.1),
    p50: quantile(0.5),
    p90: quantile(0.9),
  };
}

const starter: Build = {
  level: 1,
  klass: "unaligned",
  equipped: false,
  allocation: "unspent",
};
const early: Build = {
  level: 6,
  klass: "ranged",
  equipped: true,
  allocation: "luck",
};
const developed: Build = { ...early, level: 20, allocation: "dexterity" };

type Policy = {
  name: string;
  habitat: string;
  rod?: string;
  hook?: string;
  bait?: string;
  selfCaught?: boolean;
  switchHabitats?: boolean;
  established?: boolean;
  heavy?: boolean;
  days?: number;
  casts?: number;
  target?: string;
  engage?: boolean;
  build?: Build;
  bankroll?: number;
  finiteStock?: number;
};

const policies: Policy[] = [
  ...habitats.flatMap(({ id: habitat }) => [
    { name: "casual-bare", habitat },
    { name: "casual-bread", habitat, bait: bread },
    { name: "casual-heavy", habitat, heavy: true },
    {
      name: "commercial-barbed",
      habitat,
      rod: "merchants-rod",
      hook: barbed,
      bait: bread,
      days: 3,
    },
    {
      name: "commercial-retention",
      habitat,
      rod: "merchants-rod",
      hook: retention,
      bait: bread,
      days: 3,
    },
  ]),

  { name: "commercial-bare", habitat: sea, days: 3, build: early },
  { name: "commercial-bare", habitat: spring, days: 3 },
  {
    name: "commercial-heavy",
    habitat: sea,
    heavy: true,
    rod: reinforced,
    hook: retention,
    bait: bread,
    days: 3,
    build: early,
  },
  { name: "heavy-unlimited", habitat: spring, heavy: true, casts: 1200 },
  {
    name: "commercial-switch",
    habitat: sea,
    bait: bread,
    hook: barbed,
    rod: reinforced,
    days: 3,
    switchHabitats: true,
    build: early,
  },
  {
    name: "commercial-single-day",
    habitat: sea,
    bait: bread,
    hook: barbed,
    rod: reinforced,
    casts: 120,
    build: early,
  },
  {
    name: "commercial-reinforced-stay",
    habitat: sea,
    bait: bread,
    hook: barbed,
    rod: reinforced,
    days: 3,
    build: early,
  },
  {
    name: "commercial-established",
    habitat: sea,
    bait: bread,
    hook: barbed,
    rod: reinforced,
    days: 3,
    switchHabitats: true,
    established: true,
    build: early,
  },
  {
    name: "commercial-developed",
    habitat: sea,
    bait: bread,
    hook: barbed,
    rod: reinforced,
    days: 3,
    build: developed,
    established: true,
  },
  ...[false, true].map((selfCaught) => ({
    name: selfCaught ? "commercial-self-caught" : "commercial-retail-fish",
    habitat: "kinetic-reservoir",
    bait: "murkfin",
    selfCaught,
    hook: retention,
    days: 3,
    build: early,
  })),
  ...[false, true].map((established) => ({
    name: established ? "whale-established" : "whale-first",
    habitat: sea,
    bait: lure,
    hook: retention,
    target: "aether-whale",
    days: 3,
    bankroll: 2000,
    established,
    build: early,
  })),
  {
    name: "specimen-flounder",
    habitat: spring,
    rod: "merchants-rod",
    hook: barbed,
    bait: bread,
    target: "supreme-flounder",
    finiteStock: 50,
    build: early,
  },
  {
    name: "specimen-ray",
    habitat: sea,
    rod: reinforced,
    hook: retention,
    bait: "elemental-flies",
    target: "thermal-ray",
    finiteStock: 50,
    build: early,
  },
  {
    name: "starter-hunt",
    habitat: spring,
    bait: "ember-scraps",
    hook: grapnel,
    engage: true,
    target: "cinder-minnow",
    finiteStock: 50,
    bankroll: 100,
  },
  ...["abyssal-chum", scent].flatMap((bait) =>
    (
      [
        ["ferrite-leviathan", reinforced],
        ["vortex-hydra", stalker],
      ] as const
    ).map(([target, rod]): Policy => ({
      name: "legendary-hunt",
      habitat: sea,
      bait,
      target,
      rod,
      hook: grapnel,
      engage: true,
      days: 3,
      bankroll: 3000,
      build: { ...developed, level: target === "vortex-hydra" ? 50 : 40 },
    })),
  ),
];

function session(policy: Policy, seed: number) {
  const build = policy.build ?? starter;
  const initial = loadout(build);
  const random = seededRandom(seed);
  const combatRandom = seededRandom(seed + 0x100000);
  const dropRandom = seededRandom(seed + 0x200000);
  const rod = catalog.rods.get(policy.rod ?? simple)!;
  const hook = catalog.hooks.get(policy.hook ?? iron)!;
  const baitId = policy.bait ? catalog.baitItems.get(policy.bait)! : null;
  const purchased = Boolean(baitId && !policy.selfCaught);
  const seen = new Set(policy.established ? catalog.catches.keys() : []);
  const won = new Set<string>();
  const caught = new Map<number, number>();
  const days = policy.days ?? 1;
  const castsPerDay =
    policy.casts ?? (policy.finiteStock || days > 1 ? 120 : 30);
  const initialGold = policy.bankroll ?? (build.level === 1 ? 125 : 500);
  const startingXp = getLevelStartXp(build.level);
  let cash = initialGold;
  let hp = initial.stats.maxHp;
  let remaining = 0;
  let whaleSeen = !!policy.established;
  let firstTarget: number | null = null;
  let firstDrop: number | null = null;
  let firstDropNet: number | null = null;
  let location = policy.selfCaught ? spring : policy.habitat;
  const totals = {
    casts: 0,
    ordinary: 0,
    catchXp: 0,
    discoveryXp: 0,
    sightingXp: 0,
    battleXp: 0,
    firstWinXp: 0,
    gross: 0,
    sold: 0,
    baitSpent: 0,
    forgoneSale: 0,
    used: 0,
    preserved: 0,
    stocked: 0,
    switches: 0,
    shopping: 0,
    selling: 0,
    releases: 0,
    healing: 0,
    revival: 0,
    healTrips: 0,
    hostiles: 0,
    sightings: 0,
    win: 0,
    loss: 0,
    draw: 0,
    combatGold: 0,
    drops: 0,
    targets: 0,
    nextLevelCast: 0,
  };
  function heldValue() {
    return [...caught].reduce((sum, [id, count]) => sum + sale(id) * count, 0);
  }
  function sellFish(reserve: number) {
    let proceeds = 0;
    for (const [id, quantity] of caught) {
      const kept = id === baitId ? Math.min(quantity, reserve) : 0;
      proceeds += sale(id) * (quantity - kept);
      caught.set(id, kept);
    }
    totals.sold += proceeds;
    totals.selling += Number(proceeds > 0);
    cash += proceeds;
  }
  const xp = () =>
    totals.catchXp +
    totals.discoveryXp +
    totals.sightingXp +
    totals.battleXp +
    totals.firstWinXp;
  for (let day = 0; day < days; day++) {
    const depletion = new Map(
      habitats.map(({ id, abundance }) => [
        id,
        policy.heavy ? 10 * abundance.halfDepletionCatches : 0,
      ]),
    );
    if (purchased) {
      const desired = (policy.finiteStock ?? castsPerDay) - remaining;
      const units = Math.min(desired, Math.floor(cash / price(baitId!)));
      const cost = units * price(baitId!);
      remaining += units;
      totals.stocked += units;
      totals.shopping += Number(units > 0);
      totals.baitSpent += cost;
      cash -= cost;
    }
    for (let cast = 0; cast < castsPerDay; cast++) {
      if (policy.finiteStock && remaining === 0) break;
      let habitatId = policy.habitat;
      if (policy.selfCaught && !(caught.get(baitId!) ?? 0)) habitatId = spring;
      if (policy.switchHabitats) {
        // Prefer Spectral Sea until half depletion, then move to the next
        // habitat with available abundance, returning to Sea if all are low.
        habitatId =
          [sea, "desolate-strait", "kinetic-reservoir", spring].find(
            (id) =>
              depletion.get(id)! <
              habitats.find((habitat) => habitat.id === id)!.abundance
                .halfDepletionCatches,
          ) ?? sea;
      }
      totals.switches += Number(location !== habitatId);
      location = habitatId;
      const bait = (policy.selfCaught ? caught.get(baitId!) : remaining)
        ? policy.bait!
        : null;
      const current = loadout(build, startingXp + xp());
      const result = resolveFishingCast(
        catalog.ecology,
        {
          habitatId,
          baitId: bait,
          rod: rod.effects,
          hook: hook.effects,
          ordinaryCatches: depletion.get(habitatId)!,
          luckBonus: current.effects.rareRewardBonus,
        },
        random,
      );
      totals.casts++;
      totals.preserved += Number(result.bait === "preserve");
      if (result.bait === "consume") {
        totals.used++;
        if (policy.selfCaught) {
          caught.set(baitId!, caught.get(baitId!)! - 1);
          totals.forgoneSale += sale(baitId!);
        } else remaining--;
      }
      if (result.kind === "empty") continue;
      const key = result.creatureId;
      if (key === policy.target) {
        totals.targets++;
        firstTarget ??= totals.casts;
      }
      if (result.kind === "ordinary") {
        const fish = catalog.catches.get(key)!;
        caught.set(fish.itemId, (caught.get(fish.itemId) ?? 0) + 1);
        depletion.set(habitatId, depletion.get(habitatId)! + 1);
        totals.ordinary++;
        totals.gross += sale(fish.itemId);
        totals.catchXp += fish.xp;
        if (!seen.has(key)) {
          totals.discoveryXp +=
            firstFishingCatchXp[byId.get(fish.itemId)!.rarity ?? "common"];
          seen.add(key);
        }
      } else if (result.kind === "peaceful") {
        const profile = catalog.peaceful.get(key)!;
        totals.sightings++;
        totals.sightingXp += whaleSeen ? profile.repeat : profile.first;
        whaleSeen = true;
      } else {
        totals.hostiles++;
        if (!policy.engage || key !== policy.target) {
          totals.releases++;
          continue;
        }
        const profile = catalog.hostiles.get(key)!;
        const { enemy, playerModifiers } = getAquaticCombatEffects(
          profile.enemy,
          bait ? catalog.enemyAttackMultipliers?.get(bait) : 1,
          rod.combat,
          hook.combat,
        );
        const fighter = combatant(build, current, hp);
        const battle = simulateBattle(
          { ...fighter, ...applyBattleModifiers(fighter, playerModifiers) },
          enemy,
          profile.gold,
          { random: combatRandom },
        );
        totals[battle.outcome]++;
        hp = battle.playerHp;
        if (battle.outcome === "win") {
          totals.combatGold += battle.goldEarned;
          cash += battle.goldEarned;
          totals.battleXp += profile.xp;
          if (!won.has(key)) {
            won.add(key);
            totals.firstWinXp += profile.firstWinXp;
          }
          if (profile.drop && dropRandom() < profile.drop.chance) {
            totals.drops++;
            firstDrop ??= totals.casts;
          }
        }
        const maxHp = loadout(build, startingXp + xp()).stats.maxHp;
        const recovery = fullRecovery(maxHp, hp);
        if (cash < recovery.healing + recovery.revival) sellFish(0);
        const revive = Math.min(cash, recovery.revival);
        totals.revival += revive;
        cash -= revive;
        hp = Math.max(1, hp);
        if (cash >= recovery.healing) {
          cash -= recovery.healing;
          totals.healing += recovery.healing;
          totals.healTrips += Number(recovery.healing + recovery.revival > 0);
          hp = maxHp;
        }
        if (firstDrop === totals.casts) {
          firstDropNet =
            cash -
            initialGold +
            heldValue() +
            (purchased ? remaining * price(baitId!) : 0);
        }
      }
      if (
        !totals.nextLevelCast &&
        startingXp + xp() >= getLevelStartXp(build.level + 1)
      )
        totals.nextLevelCast = totals.casts;
    }
    if (day < days - 1) sellFish(policy.selfCaught ? 10 : 0);
  }
  const held = heldValue();
  const unusedBait = purchased ? remaining * price(baitId!) : 0;
  assert.equal(totals.gross, totals.sold + held + totals.forgoneSale);
  assert.equal(
    cash - initialGold,
    totals.sold +
      totals.combatGold -
      totals.baitSpent -
      totals.healing -
      totals.revival,
  );
  return {
    ...totals,
    xp: xp(),
    cashChange: cash - initialGold,
    held,
    unusedBait,
    net: cash - initialGold + held + unusedBait,
    firstTarget,
    firstDrop,
    firstDropNet,
  };
}

function compareFishing(policy: Policy) {
  const runs = Array.from({ length: replications }, (_, i) =>
    session(policy, seedBase + i),
  );
  const base = loadout(policy.build ?? starter);
  const gearCost =
    price(catalog.rods.get(policy.rod ?? simple)!.itemId) +
    price(catalog.hooks.get(policy.hook ?? iron)!.itemId);
  const targetHits = runs.flatMap(({ firstTarget }) =>
    firstTarget === null ? [] : [firstTarget],
  );
  const dropHits = runs.flatMap(({ firstDrop }) =>
    firstDrop === null ? [] : [firstDrop],
  );
  const netAtDrop = runs.flatMap(({ firstDropNet }) =>
    firstDropNet === null ? [] : [firstDropNet],
  );
  const levels = runs.flatMap(({ nextLevelCast }) =>
    nextLevelCast ? [nextLevelCast] : [],
  );
  return {
    policy,
    base,
    gearCost,
    targets: {
      count: targetHits.length,
      observedOnly: distribution(targetHits),
    },
    drops: {
      count: dropHits.length,
      observedOnly: distribution(dropHits),
      netAtDrop: distribution(netAtDrop),
    },
    nextLevel: { count: levels.length, observedOnly: distribution(levels) },
    stats: Object.fromEntries(
      Object.keys(runs[0])
        .filter(
          (key) =>
            ![
              "firstTarget",
              "firstDrop",
              "firstDropNet",
              "nextLevelCast",
            ].includes(key),
        )
        .map((key) => [
          key,
          distribution(
            runs.map((row) => row[key as keyof typeof row] as number),
          ),
        ]),
    ),
  };
}

function compareCombat(
  build: Build,
  target: number | string,
  frenzied = false,
) {
  const base = loadout(build);
  const hp = base.stats.maxHp;
  const profile =
    typeof target === "number" ? null : catalog.hostiles.get(target)!;
  const enemy =
    typeof target === "number"
      ? createTrainingDummy(target)
      : getAquaticCombatEffects(
          profile!.enemy,
          frenzied ? catalog.enemyAttackMultipliers?.get(scent) : 1,
        ).enemy;
  const reward = profile?.gold ?? Number(target) * 10;
  const xp = profile?.xp ?? reward;
  const counts = { win: 0, loss: 0, draw: 0 };
  const potion = stock.find(({ name }) => name === "Lesser Potion")!;
  const potionCapacity = getPotionCapacity(potion.effectValue!, base.effects);
  const outcomes = Array.from({ length: fights }, (_, i) => {
    const battle = simulateBattle(combatant(build, base, hp), enemy, reward, {
      random: seededRandom(seedBase + i),
    });
    counts[battle.outcome]++;
    const { healing, revival } = fullRecovery(hp, battle.playerHp);
    return {
      healing,
      revival,
      gold: battle.goldEarned,
      net: battle.goldEarned - healing - revival,
      potionNet:
        battle.goldEarned -
        Math.ceil(healing / potionCapacity) * potion.price! -
        revival,
      xp: battle.outcome === "win" ? xp : 0,
      actions: battle.battleLog.length - 2,
    };
  });
  return {
    target,
    build,
    base,
    frenzied,
    counts,
    stats: Object.fromEntries(
      Object.keys(outcomes[0]).map((key) => [
        key,
        distribution(outcomes.map((row) => row[key as keyof typeof row])),
      ]),
    ),
  };
}

const dominion = [
  starter,
  { ...starter, equipped: true },
  early,
  developed,
].flatMap((build) =>
  [
    ...new Set([1, Math.max(1, build.level - 2), build.level, build.level + 2]),
  ].map((target) => compareCombat(build, target)),
);
// Each benchmark repeats a fixed dummy target, restoring full HP after each
// fight when affordable and carrying credited XP, HP and cash to the next one.
const dominionSessions = [
  [starter, 3],
  [{ ...starter, equipped: true }, 3],
  [early, 8],
  [developed, 18],
] as const;
const sustainable = dominionSessions.map(([build, target]) => {
  const initial = loadout(build);
  const startingXp = getLevelStartXp(build.level);
  const runs = Array.from({ length: replications }, (_, i) => {
    const random = seededRandom(seedBase + i);
    let xp = startingXp;
    let cash = 125;
    let hp = initial.stats.maxHp;
    const totals = {
      fights: 0,
      win: 0,
      loss: 0,
      draw: 0,
      healing: 0,
      revival: 0,
      healTrips: 0,
      xp: 0,
      gold: 0,
      net: 0,
      nextLevelFight: 0,
    };
    const enemy = createTrainingDummy(target);
    for (let round = 0; round < 30; round++) {
      const current = loadout(build, xp);
      const result = simulateBattle(
        combatant(build, current, hp),
        enemy,
        target * 10,
        { random },
      );
      totals.fights++;
      totals[result.outcome]++;
      if (result.outcome === "win") xp += target * 10;
      if (!totals.nextLevelFight && xp >= getLevelStartXp(build.level + 1))
        totals.nextLevelFight = totals.fights;
      cash += result.goldEarned;
      totals.gold += result.goldEarned;
      const maxHp = loadout(build, xp).stats.maxHp;
      const recovery = fullRecovery(maxHp, result.playerHp);
      const revival = Math.min(cash, recovery.revival);
      cash -= revival;
      totals.revival += revival;
      hp = Math.max(1, result.playerHp);
      if (cash >= recovery.healing) {
        cash -= recovery.healing;
        hp = maxHp;
        totals.healing += recovery.healing;
        totals.healTrips += Number(recovery.healing + revival > 0);
      } else if (recovery.revival) {
        // Do not continue fighting at 1 HP after an unaffordable recovery.
        break;
      }
    }
    totals.xp = xp - startingXp;
    totals.net = cash - 125;
    return totals;
  });
  return {
    build,
    target,
    initial,
    stats: Object.fromEntries(
      Object.keys(runs[0]).map((key) => [
        key,
        distribution(runs.map((row) => row[key as keyof typeof row])),
      ]),
    ),
  };
});
const aquatic = [...catalog.hostiles].flatMap(([target, profile]) =>
  classes.flatMap((klass) =>
    [false, true].flatMap((equipped) =>
      (["unspent", "luck", "dexterity", "endurance"] as const).flatMap(
        (allocation) =>
          [false, true].map((frenzied) =>
            compareCombat(
              {
                level: Math.max(3, profile.level),
                klass,
                equipped,
                allocation,
              },
              target,
              frenzied,
            ),
          ),
      ),
    ),
  ),
);

const affinity = habitats.flatMap(({ id: habitatId, abundance }) =>
  [
    0,
    abundance.halfDepletionCatches,
    10 * abundance.halfDepletionCatches,
    Number.MAX_SAFE_INTEGER,
  ].flatMap((ordinaryCatches) =>
    ([0, 5, 40, "gear", "engine"] as const).flatMap((luck) => {
      const luckBonus =
        luck === "engine"
          ? 99
          : luck === "gear"
            ? getAptitudeEffects(
                { ...emptyAptitudeRanks, luck: 40 },
                {
                  ranks: { ...emptyAptitudeRanks, luck: 4 },
                  direct: emptyAptitudeRanks,
                },
              ).rareRewardBonus
            : getAptitudeEffects(
                { ...emptyAptitudeRanks, luck },
                {
                  ranks: emptyAptitudeRanks,
                  direct: emptyAptitudeRanks,
                },
              ).rareRewardBonus;
      return [
        [simple, iron],
        [stalker, iron],
        [simple, grapnel],
        [stalker, grapnel],
        [reinforced, barbed],
        [reinforced, retention],
      ].flatMap(([rod, hook]) =>
        [null, bread, scent, lure].map((baitId) => {
          const odds = getFishingCastProbabilities(catalog.ecology, {
            habitatId,
            rod: catalog.rods.get(rod)!.effects,
            hook: catalog.hooks.get(hook)!.effects,
            baitId,
            ordinaryCatches,
            luckBonus,
          });
          return {
            habitatId,
            ordinaryCatches,
            luck,
            luckBonus,
            rod,
            hook,
            baitId,
            ...odds,
          };
        }),
      );
    }),
  ),
);

console.log(
  JSON.stringify({
    catalogDigest,
    seedBase,
    replications,
    fights,
    fishing: policies.map(compareFishing),
    dominion,
    sustainable,
    aquatic,
    affinity,
    signatures: stock
      .filter((item) => item.fishingKey && item.level !== null)
      .map((signature) => ({
        signature,
        alternatives: stock.filter(
          (item) =>
            item.type === signature.type &&
            (item.type === "accessory"
              ? item.level !== null && item.level <= signature.level!
              : item.level === signature.level) &&
            !item.fishingKey,
        ),
      })),
  }),
);
