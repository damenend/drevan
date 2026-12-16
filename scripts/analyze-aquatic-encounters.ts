import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { aquaticProfiles } from "../src/db/fishing-v2-encounters";
import { fishingItems } from "../src/db/fishing-v2-catalog";
import { classWeapons } from "../src/db/ruins-loot-catalog";
import {
  emptyAptitudeRanks,
  getAptitudeEffects,
} from "../src/services/aptitude-effects";
import {
  createTrainingDummy,
  simulateBattle,
  type Combatant,
} from "../src/services/battle";
import { getNaturalStats } from "../src/services/character-stats";
import { classPassives } from "../src/services/class-passives";
import {
  getFishingCastProbabilities,
  resolveFishingCast,
} from "../src/services/fishing-ecology";
import { loadProductionFishingCatalog } from "../src/services/fishing-v2-catalog";
import { seededRandom } from "./seeded-random";

const file = process.argv[2];
if (!file)
  throw new Error("Supply a migrated and seeded disposable SQLite file.");
const sqlite = new Database(file, { readonly: true, fileMustExist: true });
const { ecology, rods, hooks, hostiles, peaceful, enemyAttackMultipliers } =
  loadProductionFishingCatalog(drizzle(sqlite));
sqlite.close();

const definitions = new Map(fishingItems.map((item) => [item.key, item]));
const random = seededRandom(0xf25001);
const fights = 1500;
const sessions = 500;
const starter = "simple-fishing-rod";
const iron = "iron-hook";
const setup = (rod = starter, hook = iron, baitId: string | null = null) => ({
  rod,
  hook,
  baitId,
});
const prices = (config: ReturnType<typeof setup>) => ({
  gear:
    definitions.get(config.rod)!.price! + definitions.get(config.hook)!.price!,
  bait: config.baitId ? definitions.get(config.baitId)!.price! : 0,
});
const format = (value: number) => Number(value.toFixed(3));
const percent = (value: number) => format(value * 100);

function measure(player: Combatant, enemy: Combatant) {
  const totals = {
    win: 0,
    loss: 0,
    draw: 0,
    dealt: 0,
    received: 0,
    actions: 0,
    remaining: 0,
    healing: 0,
  };
  for (let i = 0; i < fights; i++) {
    const battle = simulateBattle(player, enemy, 0, { random });
    totals[battle.outcome]++;
    totals.dealt += enemy.hp - battle.enemyHp;
    totals.received += player.hp - battle.playerHp;
    totals.remaining += battle.playerHp;
    totals.actions += battle.battleLog.length - 2;
    // Restore with 10-HP Lesser Potions, with a Revival Potion after defeat.
    totals.healing +=
      5 * Math.ceil((player.hp - Math.max(1, battle.playerHp)) / 10) +
      (battle.playerHp === 0 ? 25 : 0);
  }
  return {
    win: totals.win / fights,
    loss: totals.loss / fights,
    draw: totals.draw / fights,
    dealt: totals.dealt / fights,
    received: totals.received / fights,
    actions: totals.actions / fights,
    remaining: totals.remaining / fights,
    healing: totals.healing / fights,
  };
}

for (const habitat of ecology.habitats) {
  for (const { creatureId } of habitat.population) {
    const profile = hostiles.get(creatureId);
    const sighting = peaceful.get(creatureId);
    if (!profile && !sighting) continue;
    const theme =
      (
        {
          "cinder-minnow": "ember-scraps",
          "atomic-crab": "ember-scraps",
          "grave-steel-serpent": "abyssal-chum",
          "ferrite-leviathan": "abyssal-chum",
          "vortex-hydra": "abyssal-chum",
          "aether-whale": "amplified-lure",
        } as Record<string, string>
      )[creatureId] ?? "hunters-scent";
    const requiredRod =
      creatureId === "ferrite-leviathan" ? "reinforced-rod" : starter;
    function input(
      config: ReturnType<typeof setup>,
      ordinaryCatches = 0,
      luckBonus = 0,
    ) {
      return {
        habitatId: habitat.id,
        rod: rods.get(config.rod)!.effects,
        hook: hooks.get(config.hook)!.effects,
        baitId: config.baitId,
        ordinaryCatches,
        luckBonus,
      };
    }
    function odds(config: ReturnType<typeof setup>, catches = 0, luck = 0) {
      return getFishingCastProbabilities(ecology, input(config, catches, luck));
    }
    function target(result: ReturnType<typeof odds>) {
      return (
        result.outcomes.find((row) => row.creatureId === creatureId)
          ?.probability ?? 0
      );
    }

    const directed = setup(requiredRod, iron, theme);
    const configs = ["stalker-rod", requiredRod, "axe-rod"].flatMap((rod) =>
      ["grapnel-hook", "barbed-hook", "retention-hook"].flatMap((hook) =>
        [...new Set([theme, "hunters-scent", "bread-ball"])].map((bait) =>
          setup(rod, hook, bait),
        ),
      ),
    );
    const best = configs.sort(
      (left, right) => target(odds(right)) - target(odds(left)),
    )[0];
    const cases = {
      incidental: setup(),
      unbaitedEligible: setup(requiredRod),
      bread: setup(requiredRod, iron, "bread-ball"),
      commercial: setup("merchants-rod", "barbed-hook", "bread-ball"),
      directed,
      generic: setup(
        requiredRod === starter ? "stalker-rod" : requiredRod,
        "grapnel-hook",
        "hunters-scent",
      ),
      best,
    };
    console.log(`\n${creatureId} / ${habitat.id}`);
    console.table(
      Object.entries(cases).map(([label, config]) => {
        const result = odds(config);
        const p = target(result);
        const quantile = (q: number) =>
          Math.ceil(Math.log1p(-q) / Math.log1p(-p));
        const gross = result.outcomes.reduce(
          (sum, row) =>
            sum +
            (row.kind === "ordinary"
              ? row.probability * definitions.get(row.creatureId)!.sellPrice!
              : 0),
          0,
        );
        const expense =
          prices(config).bait * (1 - (result.baitPreservationProbability ?? 0));
        return {
          label,
          ...config,
          pct: percent(p),
          mean: format(1 / p),
          p50: quantile(0.5),
          p90: quantile(0.9),
          p95: quantile(0.95),
          dry50: percent((1 - p) ** 50),
          dry100: percent((1 - p) ** 100),
          dry250: percent((1 - p) ** 250),
          halfPct: percent(
            target(odds(config, habitat.abundance.halfDepletionCatches)),
          ),
          luckPct: percent(target(odds(config, 0, 0.375))),
          gear: prices(config).gear,
          cycleBait: p ? format(expense / p) : null,
          cycleFish: p ? format(gross / p) : null,
          fishPerCast: format(gross),
          baitPerCast: format(expense),
        };
      }),
    );

    for (const [label, config, stock] of [
      ["commercial", cases.commercial, 50],
      ["directed", directed, 50],
      ["specialized", best, 50],
      ["specialized-large", best, 250],
    ] as const) {
      let successes = 0,
        casts = 0,
        spent = 0,
        gross = 0,
        interruptions = 0,
        catchXp = 0;
      for (let i = 0; i < sessions; i++) {
        let remaining = stock,
          catches = 0;
        while (remaining > 0) {
          const result = resolveFishingCast(
            ecology,
            input(config, catches),
            random,
          );
          casts++;
          if (result.bait === "consume") {
            remaining--;
            spent += prices(config).bait;
          }
          if (result.kind === "empty") continue;
          if (result.creatureId === creatureId) {
            successes++;
            break;
          }
          if (result.kind === "ordinary") {
            catches++;
            const fish = definitions.get(result.creatureId)!;
            gross += fish.sellPrice!;
            catchXp += {
              common: 2,
              uncommon: 5,
              rare: 15,
              epic: 40,
              legendary: 100,
            }[fish.rarity!];
          }
          if (result.kind === "hostile") interruptions++; // Release and continue.
        }
      }
      console.log(
        JSON.stringify({
          label,
          sessions,
          stock,
          successes,
          casts,
          spent,
          gross,
          interruptions,
          catchXp,
        }),
      );
    }

    if (sighting) {
      console.log({
        firstXpPerCast: format(target(odds(best)) * sighting.first),
        repeatXpPerCast: format(target(odds(best)) * sighting.repeat),
      });
      continue;
    }
    if (!profile) continue;
    const raw = aquaticProfiles[creatureId as keyof typeof aquaticProfiles];
    const exp = Array.from(
      { length: profile.level - 1 },
      (_, i) => 15 * (i + 1) * (i + 4),
    ).reduce((a, b) => a + b, 0);
    const stats = getNaturalStats(exp);
    const rows = [];
    for (const klass of ["melee", "caster", "ranged"] as const) {
      for (const prepared of [false, true]) {
        const tier = Math.floor(profile.level / 10) - 1;
        const weapon = classWeapons.find(
          (item) => item.requiredClass === klass,
        )!;
        const player: Combatant = {
          name: klass,
          hp:
            stats.maxHp +
            (prepared
              ? 5 +
                (tier < 1 && weapon.effect === "max_hp"
                  ? weapon.effectValue
                  : 0)
              : 0),
          attackPower:
            stats.attackPower +
            (prepared
              ? tier >= 1
                ? 6 + 3 * tier
                : weapon.effect === "attack_power"
                  ? weapon.effectValue
                  : 0
              : 0),
          defense: prepared
            ? tier >= 1
              ? 8 + 2 * tier
              : 4 + (weapon.effect === "defense" ? weapon.effectValue : 0)
            : 0,
          speed: stats.speed,
          passive: classPassives[klass],
          criticalChanceBonus: getAptitudeEffects(
            {
              ...emptyAptitudeRanks,
              dexterity: prepared ? Math.min(40, profile.level - 1) : 0,
              luck: prepared ? 0 : Math.min(40, profile.level - 1),
            },
            { ranks: emptyAptitudeRanks, direct: emptyAptitudeRanks },
          ).criticalBonus,
        };
        const baseline = measure(player, createTrainingDummy(profile.level));
        rows.push({
          klass,
          prepared,
          configuration: "dummy",
          ...baseline,
          rewardXp: profile.level * 10,
          rewardGold: profile.level * 10,
        });
        for (const [configuration, axe, scent] of [
          ["standard", 0, false],
          ["axe", 3, false],
          ["scent", 0, true],
          ["axe-scent", 3, true],
        ] as const) {
          const result = measure(
            { ...player, attackPower: player.attackPower + axe },
            {
              ...profile.enemy,
              attackPower: Math.ceil(
                raw.enemy.attackPower *
                  (scent ? enemyAttackMultipliers.get("hunters-scent")! : 1),
              ),
            },
          );
          const compatible = configs.find(
            (config) =>
              (config.rod === "axe-rod") === Boolean(axe) &&
              (config.baitId === "hunters-scent") === scent &&
              target(odds(config)) > 0,
          );
          const combined =
            compatible &&
            (() => {
              const biteOdds = odds(compatible);
              const p = target(biteOdds);
              const expense =
                prices(compatible).bait *
                (1 - (biteOdds.baitPreservationProbability ?? 0));
              let catchXp = 0,
                fishGold = 0;
              for (const row of biteOdds.outcomes) {
                if (row.kind !== "ordinary") continue;
                const fish = definitions.get(row.creatureId)!;
                fishGold += row.probability * fish.sellPrice!;
                catchXp +=
                  row.probability *
                  {
                    common: 2,
                    uncommon: 5,
                    rare: 15,
                    epic: 40,
                    legendary: 100,
                  }[fish.rarity!];
              }
              const perCastDrop = p * result.win * (profile.drop?.chance ?? 0);
              return {
                cycleXp: catchXp / p + profile.xp * result.win,
                cycleNet:
                  (fishGold - expense) / p +
                  profile.gold * result.win -
                  result.healing,
                castsPerDrop: perCastDrop ? 1 / perCastDrop : null,
                baitPerDrop: perCastDrop ? expense / perCastDrop : null,
                dry250Drop: profile.drop ? (1 - perCastDrop) ** 250 : null,
              };
            })();
          rows.push({
            klass,
            prepared,
            configuration,
            ...result,
            bait: compatible?.baitId,
            rod: compatible?.rod,
            hook: compatible?.hook,
            ...combined,
            rewardXp: profile.xp,
            rewardGold: profile.gold,
          });
        }
      }
    }
    console.table(
      rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [
            key,
            typeof value === "number" ? format(value) : value,
          ]),
        ),
      ),
    );
  }
}
