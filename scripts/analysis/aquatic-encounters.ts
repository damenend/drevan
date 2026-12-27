import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import {
  starterHookKey as iron,
  starterRodKey as starter,
} from "../../src/db/fishing-catalog";
import { items, type CharacterClass } from "../../src/db/schema";
import { LESSER_POTION } from "../../src/db/ruins-loot-catalog";
import { REVIVAL_POTION } from "../../src/db/starter-supplies";
import {
  APTITUDE_RANK_CAP,
  emptyAptitudeRanks,
  getAptitudeEffects,
  getPotionCapacity,
} from "../../src/services/character/aptitude-effects";
import {
  createTrainingDummy,
  type Combatant,
} from "../../src/services/combat/battle";
import { applyBattleModifiers } from "../../src/services/character/stats";
import { fixtureLoadout, analysisFighter } from "../fixtures/combatants";
import { getLevelStartXp } from "../../src/services/character/progression";
import { getAquaticCombatEffects } from "../../src/services/fishing/combat";
import { simulateBattle } from "../../src/services/combat/battle";
import {
  getFishingCastProbabilities,
  resolveFishingCast,
} from "../../src/services/fishing/ecology";
import { loadProductionFishingCatalog } from "../../src/services/fishing/catalog";
import { seededRandom } from "../fixtures/seeded-random";

function main() {
  const file = process.argv[2];
  if (!file)
    throw new Error("Supply a migrated and seeded disposable SQLite file.");
  const sqlite = new Database(file, { readonly: true, fileMustExist: true });
  const database = drizzle(sqlite);
  const {
    ecology,
    rods,
    hooks,
    baitItems,
    catches,
    hostiles,
    peaceful,
    enemyAttackMultipliers,
  } = loadProductionFishingCatalog(database);
  const stock = database.select().from(items).all();
  sqlite.close();

  const itemsById = new Map(stock.map((item) => [item.id, item]));
  const itemsByName = new Map(stock.map((item) => [item.name, item]));
  const lesserPotion = itemsByName.get(LESSER_POTION)!;
  const revivalPotion = itemsByName.get(REVIVAL_POTION)!;
  const random = seededRandom(0xf25001);
  const fights = 1500;
  const sessions = 500;
  const setup = (rod = starter, hook = iron, baitId: string | null = null) => ({
    rod,
    hook,
    baitId,
  });
  function prices({ rod, hook, baitId }: ReturnType<typeof setup>) {
    return {
      gear:
        itemsById.get(rods.get(rod)!.itemId)!.price! +
        itemsById.get(hooks.get(hook)!.itemId)!.price!,
      bait: baitId ? itemsById.get(baitItems.get(baitId)!)!.price! : 0,
    };
  }

  function catchReward(creatureId: string) {
    const { itemId, xp } = catches.get(creatureId)!;
    return { xp, gold: itemsById.get(itemId)!.sellPrice! };
  }

  function expectedCatchRewards(
    outcomes: ReturnType<typeof getFishingCastProbabilities>["outcomes"],
  ) {
    const totals = { xp: 0, gold: 0 };
    for (const { creatureId, kind, probability } of outcomes) {
      if (kind !== "ordinary") continue;
      const reward = catchReward(creatureId);
      totals.xp += reward.xp * probability;
      totals.gold += reward.gold * probability;
    }
    return totals;
  }

  function representativeCombatant(
    level: number,
    klass: CharacterClass,
    prepared: boolean,
  ) {
    const exp = getLevelStartXp(level);
    // Use the class weapon and Armor +2 until the level-20 conventional tier.
    const eligible = stock.filter(
      (item) =>
        item.price !== null &&
        item.level !== null &&
        item.level <= level &&
        item.fishingKey === null,
    );
    const strongestConventional = (slot: "armor" | "weapon") =>
      eligible
        .filter((item) => item.type === slot && item.requiredClass === null)
        .reduce((best, item) => (item.level! > best.level! ? item : best));
    const gear = prepared
      ? [
          level < 20
            ? eligible.find(
                (item) =>
                  item.type === "weapon" && item.requiredClass === klass,
              )!
            : strongestConventional("weapon"),
          level < 20
            ? itemsByName.get("Armor +2")!
            : strongestConventional("armor"),
          itemsByName.get("Wayfarer Band")!,
        ]
      : [];
    const { fighter: player, effects } = analysisFighter(
      klass,
      fixtureLoadout(exp, klass, gear),
      {
        ...emptyAptitudeRanks,
        dexterity: prepared ? Math.min(APTITUDE_RANK_CAP, level - 1) : 0,
        luck: prepared ? 0 : Math.min(APTITUDE_RANK_CAP, level - 1),
      },
    );
    return {
      player,
      luckBonus: effects.rareRewardBonus,
      capacity: getPotionCapacity(lesserPotion.effectValue!, effects),
    };
  }

  const format = (value: number) => Number(value.toFixed(3));
  const percent = (value: number) => format(value * 100);

  function measure(player: Combatant, enemy: Combatant, capacity: number) {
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
      // Restore with Lesser Potions, with a Revival Potion after defeat.
      totals.healing +=
        lesserPotion.price! *
          Math.ceil(
            (player.hp - (battle.playerHp || revivalPotion.effectValue!)) /
              capacity,
          ) +
        (battle.playerHp === 0 ? revivalPotion.price! : 0);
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
        return getFishingCastProbabilities(
          ecology,
          input(config, catches, luck),
        );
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
          const { gold: gross } = expectedCatchRewards(result.outcomes);
          const expense =
            prices(config).bait *
            (1 - (result.baitPreservationProbability ?? 0));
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
            luckPct: percent(
              target(
                odds(
                  config,
                  0,
                  getAptitudeEffects(
                    { ...emptyAptitudeRanks, luck: 5 },
                    { ranks: emptyAptitudeRanks, direct: emptyAptitudeRanks },
                  ).rareRewardBonus,
                ),
              ),
            ),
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
              const reward = catchReward(result.creatureId);
              gross += reward.gold;
              catchXp += reward.xp;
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
      const rows = [];
      for (const klass of ["melee", "caster", "ranged"] as const) {
        for (const prepared of [false, true]) {
          const { player, luckBonus, capacity } = representativeCombatant(
            profile.level,
            klass,
            prepared,
          );
          const baseline = measure(
            player,
            createTrainingDummy(profile.level),
            capacity,
          );
          rows.push({
            klass,
            prepared,
            configuration: "dummy",
            ...baseline,
            rewardXp: profile.level * 10,
            rewardGold: profile.level * 10,
          });
          for (const [configuration, axe, scent] of [
            ["standard", false, false],
            ["axe", true, false],
            ["scent", false, true],
            ["axe-scent", true, true],
          ] as const) {
            const compatible = configs
              .filter(
                (config) =>
                  (config.rod === "axe-rod") === axe &&
                  (config.baitId === "hunters-scent") === scent,
              )
              .map((config) => ({ config, odds: odds(config, 0, luckBonus) }))
              .sort((left, right) => target(right.odds) - target(left.odds))
              .find((candidate) => target(candidate.odds) > 0);
            // Keep hypothetical combat comparisons for ineligible combinations.
            const rod =
              compatible?.config.rod ?? (axe ? "axe-rod" : requiredRod);
            const hook = compatible?.config.hook ?? iron;
            const bait =
              compatible?.config.baitId ?? (scent ? "hunters-scent" : null);
            const { enemy, playerModifiers } = getAquaticCombatEffects(
              profile.enemy,
              bait === null ? undefined : enemyAttackMultipliers?.get(bait),
              rods.get(rod)!.combat,
              hooks.get(hook)!.combat,
            );
            const result = measure(
              { ...player, ...applyBattleModifiers(player, playerModifiers) },
              enemy,
              capacity,
            );
            const combined =
              compatible &&
              (() => {
                const p = target(compatible.odds);
                const expense =
                  prices(compatible.config).bait *
                  (1 - (compatible.odds.baitPreservationProbability ?? 0));
                const rewards = expectedCatchRewards(compatible.odds.outcomes);
                const perCastDrop =
                  p * result.win * (profile.drop?.chance ?? 0);
                return {
                  cycleXp: rewards.xp / p + profile.xp * result.win,
                  cycleNet:
                    (rewards.gold - expense) / p +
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
              luckBonus,
              bait: compatible?.config.baitId,
              rod: compatible?.config.rod,
              hook: compatible?.config.hook,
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
}
if (require.main === module) main();
