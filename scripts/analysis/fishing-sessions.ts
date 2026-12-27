import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { items, type CharacterClass } from "../../src/db/schema";
import {
  APTITUDE_RANK_CAP,
  emptyAptitudeRanks,
  getAptitudeEffects,
  getPotionCapacity,
} from "../../src/services/character/aptitude-effects";
import { createTrainingDummy } from "../../src/services/combat/battle";
import { applyBattleModifiers } from "../../src/services/character/stats";
import { simulateBattle } from "../../src/services/combat/battle";
import { fixtureLoadout, analysisFighter } from "../fixtures/combatants";
import { firstFishingCatchXp } from "../../src/services/fishing/discovery";
import {
  getFishingCastProbabilities,
  resolveFishingCast,
} from "../../src/services/fishing/ecology";
import { loadProductionFishingCatalog } from "../../src/services/fishing/catalog";
import { getAquaticCombatEffects } from "../../src/services/fishing/combat";
import {
  getLevelStartXp,
  getProgression,
} from "../../src/services/character/progression";
import { seededRandom } from "../fixtures/seeded-random";

function distribution(values: number[]) {
  const n = values.length;
  if (!n)
    return { mean: null, standardError: null, p10: null, p50: null, p90: null };
  const ordered = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  // A single observation has a mean but no sample variance.
  const standardError =
    n === 1
      ? null
      : Math.sqrt(
          values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
            (n - 1) /
            n,
        );
  const quantile = (q: number) => ordered[Math.ceil(q * n) - 1];
  return {
    mean,
    standardError,
    p10: quantile(0.1),
    p50: quantile(0.5),
    p90: quantile(0.9),
  };
}

/** Null marks a missed event. Keep every trial in the success denominator. */
export function summarizeWait(waits: (number | null)[]) {
  const observed = waits.filter((value) => value !== null);
  return {
    count: observed.length,
    trials: waits.length,
    observedOnly: distribution(observed),
  };
}

export function summarizeDrops(
  runs: { firstDrop: number | null; firstDropNet: number | null }[],
) {
  return {
    ...summarizeWait(runs.map((row) => row.firstDrop)),
    netAtDrop: distribution(
      runs.flatMap(({ firstDropNet }) =>
        firstDropNet === null ? [] : [firstDropNet],
      ),
    ),
  };
}

function main() {
  const filename = process.argv[2];
  assert.ok(filename, "Supply a migrated and seeded disposable SQLite file.");
  const experiments = process.argv.includes("--experiments");
  const sqlite = new Database(filename, {
    readonly: true,
    fileMustExist: true,
  });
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
  // Preserve the historical stock and ecology digest. Base catch XP is compiled
  // into the catalog, so fingerprint the ordinary rewards as well.
  const ordinaryRewardCatalogDigest = createHash("sha256")
    .update(
      JSON.stringify({
        catalogDigest,
        baseCatchXp: [...catalog.catches].map(([id, { xp }]) => [id, xp]),
        firstFishingCatchXp,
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
    modest?: boolean;
    signature?: string;
    signatureValue?: number;
    allocation: keyof typeof emptyAptitudeRanks | "unspent";
  };

  function loadout(build: Build, exp = getLevelStartXp(build.level)) {
    const gear: Item[] = [];
    if (build.equipped) {
      const eligible = stock.filter(
        (item) =>
          item.price !== null &&
          item.level !== null &&
          item.level <=
            (build.modest
              ? Math.max(1, Math.floor(build.level * 0.7))
              : build.level) &&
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
    if (build.signature) {
      const item = stock.find(
        ({ fishingKey }) => fishingKey === build.signature,
      )!;
      assert.ok(item.level! <= build.level);
      const index = gear.findIndex(({ type }) => type === item.type);
      gear.splice(index < 0 ? gear.length : index, Number(index >= 0), {
        ...item,
        effectValue: build.signatureValue ?? item.effectValue,
      });
    }
    const ranks = { ...emptyAptitudeRanks };
    if (build.allocation !== "unspent")
      ranks[build.allocation] = Math.min(build.level - 1, APTITUDE_RANK_CAP);
    const snapshot = fixtureLoadout(exp, build.klass, gear);
    const { effects, fighter } = analysisFighter(build.klass, snapshot, ranks);
    const { stats } = snapshot;
    return {
      stats,
      fighter,
      effects,
      ranks,
      gear: gear.map(({ name }) => name),
      gearCost: gear.reduce((total, item) => total + (item.price ?? 0), 0),
    };
  }

  type Loadout = ReturnType<typeof loadout>;
  function combatant({ fighter }: Loadout, hp: number) {
    return { ...fighter, hp };
  }

  function fullRecovery(maxHp: number, hp: number) {
    return { healing: maxHp - Math.max(1, hp), revival: hp === 0 ? 10 : 0 };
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
    repeatBonus?: number;
    repeatScope?: "common-uncommon";
    strictHunt?: boolean;
    victoryGold?: number;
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
    const won = new Set(policy.established ? catalog.hostiles.keys() : []);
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
    let nextLevelCast: number | null = null;
    let firstDrop: number | null = null;
    let firstDropNet: number | null = null;
    let firstSightingXp = 0;
    let longestTargetDrought = 0;
    let lastTarget = 0;
    let budgetStop = false;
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
    };
    function heldValue() {
      return [...caught].reduce(
        (sum, [id, count]) => sum + sale(id) * count,
        0,
      );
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
    // Equipment and allocated ranks stay fixed. Natural stats change at level boundaries.
    let currentLevel = build.level;
    let currentLoadout = initial;
    function currentBuild() {
      const exp = startingXp + xp();
      const { level } = getProgression(exp);
      if (level !== currentLevel) {
        currentLevel = level;
        currentLoadout = loadout(build, exp);
      }
      return currentLoadout;
    }
    daysLoop: for (let day = 0; day < days; day++) {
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
        if (policy.strictHunt && purchased && remaining === 0) {
          budgetStop ||= cash < price(baitId!);
          break;
        }
        if (policy.finiteStock && remaining === 0) break;
        let habitatId = policy.habitat;
        if (policy.selfCaught && !(caught.get(baitId!) ?? 0))
          habitatId = spring;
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
        const current = currentBuild();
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
        longestTargetDrought = Math.max(
          longestTargetDrought,
          totals.casts -
            lastTarget -
            Number(
              result.kind !== "empty" && result.creatureId === policy.target,
            ),
        );
        if (result.kind === "empty") continue;
        const key = result.creatureId;
        if (key === policy.target) {
          totals.targets++;
          firstTarget ??= totals.casts;
          lastTarget = totals.casts;
        }
        if (result.kind === "ordinary") {
          const fish = catalog.catches.get(key)!;
          caught.set(fish.itemId, (caught.get(fish.itemId) ?? 0) + 1);
          depletion.set(habitatId, depletion.get(habitatId)! + 1);
          totals.ordinary++;
          totals.gross += sale(fish.itemId);
          const rarity = byId.get(fish.itemId)!.rarity;
          const bonus =
            policy.repeatScope === "common-uncommon" &&
            rarity !== "common" &&
            rarity !== "uncommon"
              ? 0
              : (policy.repeatBonus ?? 0);
          totals.catchXp += Math.round(fish.xp * (1 + bonus));
          if (!seen.has(key)) {
            totals.discoveryXp += firstFishingCatchXp[rarity ?? "common"];
            seen.add(key);
          }
        } else if (result.kind === "peaceful") {
          const profile = catalog.peaceful.get(key)!;
          totals.sightings++;
          if (!whaleSeen) firstSightingXp += profile.first;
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
          const fighter = combatant(current, hp);
          const battle = simulateBattle(
            { ...fighter, ...applyBattleModifiers(fighter, playerModifiers) },
            enemy,
            policy.victoryGold ?? profile.gold,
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
          const maxHp = currentBuild().stats.maxHp;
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
          if (policy.strictHunt && cash < recovery.healing && hp < maxHp) {
            budgetStop = true;
            break daysLoop;
          }
        }
        if (
          nextLevelCast === null &&
          startingXp + xp() >= getLevelStartXp(build.level + 1)
        )
          nextLevelCast = totals.casts;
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
      ...(experiments
        ? {
            firstSightingXp,
            repeatSightingXp: totals.sightingXp - firstSightingXp,
            longestTargetDrought,
            budgetStop: Number(budgetStop),
          }
        : {}),
      xp: xp(),
      cashChange: cash - initialGold,
      held,
      unusedBait,
      net: cash - initialGold + held + unusedBait,
      nextLevelCast,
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
    return {
      policy,
      comparison:
        policy.repeatBonus || policy.victoryGold !== undefined
          ? "variant"
          : "control",
      base,
      gearCost,
      targets: summarizeWait(runs.map((row) => row.firstTarget)),
      drops: summarizeDrops(runs),
      nextLevel: summarizeWait(runs.map((row) => row.nextLevelCast)),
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
    variant: {
      hpFraction?: number;
      enemy?: Partial<
        Pick<
          ReturnType<typeof createTrainingDummy>,
          "hp" | "attackPower" | "defense" | "speed"
        >
      >;
      frenzy?: number;
      rod?: string;
    } = {},
  ) {
    const base = loadout(build);
    const hp = Math.max(
      1,
      Math.floor(base.stats.maxHp * (variant.hpFraction ?? 1)),
    );
    const profile =
      typeof target === "number" ? null : catalog.hostiles.get(target)!;
    const aquaticEffects =
      profile &&
      getAquaticCombatEffects(
        { ...profile.enemy, ...variant.enemy },
        frenzied
          ? (variant.frenzy ?? catalog.enemyAttackMultipliers?.get(scent))
          : 1,
        variant.rod ? catalog.rods.get(variant.rod)!.combat : undefined,
      );
    const enemy =
      typeof target === "number"
        ? createTrainingDummy(target)
        : aquaticEffects!.enemy;
    const reward = profile?.gold ?? Number(target) * 10;
    const xp = profile?.xp ?? reward;
    const counts = { win: 0, loss: 0, draw: 0 };
    const potion = stock.find(({ name }) => name === "Lesser Potion")!;
    const potionCapacity = getPotionCapacity(potion.effectValue!, base.effects);
    const outcomes = Array.from({ length: fights }, (_, i) => {
      const fighter = combatant(base, hp);
      const battle = simulateBattle(
        {
          ...fighter,
          ...applyBattleModifiers(
            fighter,
            aquaticEffects?.playerModifiers ?? {},
          ),
        },
        enemy,
        reward,
        {
          random: seededRandom(seedBase + i),
        },
      );
      counts[battle.outcome]++;
      const { healing, revival } = fullRecovery(
        base.stats.maxHp,
        battle.playerHp,
      );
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
        ...(experiments
          ? {
              battleTime: battle.elapsedTime,
              damage: hp - battle.playerHp,
              remainingHp: battle.playerHp,
              recovery: healing + revival,
            }
          : {}),
      };
    });
    return {
      target,
      build,
      base,
      frenzied,
      ...(experiments
        ? {
            variant,
            startingHp: hp,
            comparison:
              variant.enemy || variant.frenzy || variant.rod || build.signature
                ? "variant"
                : "control",
          }
        : {}),
      counts,
      stats: Object.fromEntries(
        Object.keys(outcomes[0]).map((key) => [
          key,
          distribution(outcomes.map((row) => row[key as keyof typeof row]!)),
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
      ...new Set([
        1,
        Math.max(1, build.level - 2),
        build.level,
        build.level + 2,
      ]),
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
  const sustainable = [
    ...dominionSessions,
    ...(experiments
      ? [10, 30, 40, 50].flatMap((level) =>
          [...new Set([8, 12, 16, 20, 24, level - 2])].map(
            (target) => [{ ...developed, level }, target] as const,
          ),
        )
      : []),
  ].map(([build, target]) => {
    const initial = loadout(build);
    const startingXp = getLevelStartXp(build.level);
    const runs = Array.from({ length: replications }, (_, i) => {
      const random = seededRandom(seedBase + i);
      let xp = startingXp;
      let nextLevelFight: number | null = null;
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
      };
      const enemy = createTrainingDummy(target);
      for (let round = 0; round < 30; round++) {
        const current = loadout(build, xp);
        const result = simulateBattle(
          combatant(current, hp),
          enemy,
          target * 10,
          { random },
        );
        totals.fights++;
        totals[result.outcome]++;
        if (result.outcome === "win") xp += target * 10;
        if (nextLevelFight === null && xp >= getLevelStartXp(build.level + 1))
          nextLevelFight = totals.fights;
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
      return { totals, nextLevelFight };
    });
    const nextLevel = summarizeWait(runs.map((row) => row.nextLevelFight));
    return {
      build,
      target,
      initial,
      nextLevel,
      stats: {
        ...Object.fromEntries(
          Object.keys(runs[0].totals).map((key) => [
            key,
            distribution(
              runs.map(({ totals }) => totals[key as keyof typeof totals]),
            ),
          ]),
        ),
        nextLevelFight: nextLevel.observedOnly,
      },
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

  const lens = stock.find((item) => item.name === "Surveyor Lens")!;
  const lensGear = fixtureLoadout(getLevelStartXp(41), "unaligned", [
    lens,
  ]).aptitudeGear;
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
                  lensGear,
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
          ...(experiments
            ? [
                ["axe-rod", grapnel],
                [reinforced, grapnel],
                ["merchants-rod", barbed],
              ]
            : []),
          [stalker, iron],
          [simple, grapnel],
          [stalker, grapnel],
          [reinforced, barbed],
          [reinforced, retention],
        ].flatMap(([rod, hook]) =>
          [
            null,
            bread,
            scent,
            lure,
            ...(experiments
              ? ["abyssal-chum", "ember-scraps", "elemental-flies"]
              : []),
          ].map((baitId) => {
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

  function runExperiments() {
    const progressionPolicies = [
      policies.find((p) => p.name === "casual-bare" && p.habitat === spring)!,
      policies.find((p) => p.name === "commercial-reinforced-stay")!,
      policies.find((p) => p.name === "specimen-ray")!,
      policies.find((p) => p.name === "whale-first")!,
      ...policies.filter(
        (p) =>
          p.name === "starter-hunt" ||
          (p.name === "legendary-hunt" && p.bait === "abyssal-chum"),
      ),
    ];
    const progression = progressionPolicies.flatMap((policy) =>
      [false, true].flatMap((established) => [
        ...[0, 0.25, 0.5, 1].map((repeatBonus) =>
          compareFishing({ ...policy, established, repeatBonus }),
        ),
        compareFishing({
          ...policy,
          established,
          repeatBonus: 0.5,
          repeatScope: "common-uncommon",
        }),
      ]),
    );

    const trials = [...catalog.hostiles].flatMap(([target, profile]) =>
      classes.flatMap((klass) =>
        [
          { equipped: false },
          { equipped: true, modest: true },
          { equipped: true },
        ].flatMap((gear) =>
          (["unspent", "luck", "dexterity", "endurance"] as const).flatMap(
            (allocation) =>
              [false, true].flatMap((frenzied) =>
                [1, 0.7, 0.4].map((hpFraction) =>
                  compareCombat(
                    { ...gear, klass, allocation, level: profile.level },
                    target,
                    frenzied,
                    { hpFraction },
                  ),
                ),
              ),
          ),
        ),
      ),
    );

    const candidates = [
      "grave-steel-serpent",
      "ghost-kraken",
      "illusion-fang",
      "ferrite-leviathan",
      "vortex-hydra",
    ].flatMap((target) => {
      const profile = catalog.hostiles.get(target)!;
      const { attackPower, defense, speed, hp } = profile.enemy;
      return classes.flatMap((klass) =>
        [false, true].flatMap((frenzied) =>
          [1, 0.7].flatMap((hpFraction) => {
            const build = {
              klass,
              level: profile.level,
              equipped: true,
              allocation: "dexterity",
            } as const;
            return [
              {},
              { enemy: { attackPower: attackPower + 2 } },
              { enemy: { defense: defense + 4 } },
              { enemy: { speed: speed + 1 } },
              { enemy: { hp: hp + 10 } },
              ...(frenzied ? [{ frenzy: 1.1 }] : []),
              ...(target === "vortex-hydra" && frenzied
                ? [{ enemy: { hp: hp + 10 }, frenzy: 1.1 }]
                : []),
              { rod: "axe-rod" },
            ]
              .filter(
                ({ rod }) =>
                  rod !== "axe-rod" || target !== "ferrite-leviathan",
              )
              .map((variant) =>
                compareCombat(build, target, frenzied, {
                  ...variant,
                  hpFraction,
                }),
              );
          }),
        ),
      );
    });

    const huntTargets = [
      ["cinder-minnow", spring, "ember-scraps"],
      ["grave-steel-serpent", "kinetic-reservoir", "glassscale"],
      ["ghost-kraken", "desolate-strait", "frost-goby"],
      ["illusion-fang", sea, "hunters-scent"],
      ["ferrite-leviathan", sea, "abyssal-chum"],
      ["vortex-hydra", sea, "abyssal-chum"],
    ] as const;
    const hunting = [
      compareFishing({
        name: "starter-total-budget",
        target: "cinder-minnow",
        habitat: spring,
        bait: "ember-scraps",
        hook: grapnel,
        bankroll: 100, // 125 total minus 25 for the rod and hook.
        build: starter,
        engage: true,
        strictHunt: true,
      }),
      ...huntTargets.flatMap(([target, habitat, directed]) => {
        const level = catalog.hostiles.get(target)!.level;
        const rods =
          target === "ferrite-leviathan" ? [reinforced] : [stalker, "axe-rod"];
        return [
          ...new Set([
            directed,
            scent,
            ...(target === "grave-steel-serpent" ? ["abyssal-chum"] : []),
          ]),
        ].flatMap((bait) =>
          rods.flatMap((rod) =>
            [grapnel, retention].flatMap((hook) =>
              [100, 500, 3000].flatMap((bankroll) =>
                [
                  [30, 1],
                  [120, 1],
                  [120, 3],
                ].map(([casts, days]) =>
                  compareFishing({
                    name: "funded-hunt",
                    target,
                    habitat,
                    rod,
                    hook,
                    bait,
                    bankroll,
                    casts,
                    days,
                    engage: true,
                    strictHunt: true,
                    established: true,
                    build: { ...developed, level },
                  }),
                ),
              ),
            ),
          ),
        );
      }),
    ];

    const rewardTrials = [
      {
        target: "cinder-minnow",
        habitat: spring,
        level: 3,
        bait: "ember-scraps",
        gold: 22,
      },
      {
        target: "illusion-fang",
        habitat: sea,
        level: 30,
        bait: scent,
        gold: 300,
      },
    ].flatMap(({ target, habitat, level, bait, gold }) =>
      [undefined, gold].map((victoryGold) =>
        compareFishing({
          name: "victory-gold",
          target,
          habitat,
          bait,
          victoryGold,
          rod: stalker,
          hook: grapnel,
          engage: true,
          strictHunt: true,
          established: true,
          build: { ...developed, level },
          days: 3,
          casts: 120,
          bankroll: 3000,
        }),
      ),
    );

    const signatureFights = [...catalog.hostiles].flatMap(
      ([target, profile]) => {
        if (!profile.drop) return [];
        const signature = profile.drop.key;
        return classes.flatMap((klass) =>
          [target, profile.level, Math.min(16, profile.level - 2)].flatMap(
            (opponent) =>
              [1, 0.7].flatMap((hpFraction) =>
                [
                  {},
                  { signature },
                  ...(signature === "ferrite-carapace"
                    ? [{ signature, signatureValue: 48 }]
                    : []),
                ].map((gear) =>
                  compareCombat(
                    {
                      ...gear,
                      klass,
                      level: profile.level,
                      equipped: true,
                      allocation: "dexterity",
                    },
                    opponent,
                    false,
                    { hpFraction },
                  ),
                ),
              ),
          ),
        );
      },
    );
    return {
      progression,
      trials,
      candidates,
      hunting,
      rewardTrials,
      signatureFights,
    };
  }

  console.log(
    JSON.stringify({
      mode: experiments ? "current + experiments" : "current",
      catalogDigest,
      ordinaryRewardCatalogDigest,
      seedBase,
      replications,
      fights,
      fishing: policies.map(compareFishing),
      dominion,
      sustainable,
      aquatic,
      affinity,
      ...(experiments ? { experiments: runExperiments() } : {}),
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
}
if (require.main === module) main();
