import assert from "node:assert/strict";
import { seededRandom } from "../fixtures/seeded-random";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { fishingItems } from "../../src/db/fishing-catalog";
import {
  emptyAptitudeRanks,
  getAptitudeEffects,
} from "../../src/services/character/aptitude-effects";
import {
  getFishingCastProbabilities,
  resolveFishingCast,
  type FishingCastInput,
} from "../../src/services/fishing/ecology";
import { loadProductionFishingCatalog } from "../../src/services/fishing/catalog";

const definitions = new Map(fishingItems.map((item) => [item.key, item]));
export function summarize(
  { ecology, catches }: ReturnType<typeof loadProductionFishingCatalog>,
  input: FishingCastInput,
  unitCost: number,
) {
  const odds = getFishingCastProbabilities(ecology, input);
  const totals = { ordinary: 0, hostile: 0, peaceful: 0, xp: 0, gross: 0 };
  for (const { kind, probability, creatureId } of odds.outcomes) {
    totals[kind] += probability;
    if (kind === "ordinary") {
      totals.xp += probability * catches.get(creatureId)!.xp;
      totals.gross += probability * definitions.get(creatureId)!.sellPrice!;
    }
  }
  const expense = unitCost * (1 - (odds.baitPreservationProbability ?? 0));
  return { odds, totals, expense, net: totals.gross - expense };
}

function main() {
  const file = process.argv[2];
  if (!file)
    throw new Error(
      "Pass the path to a migrated and seeded disposable database.",
    );
  const sqlite = new Database(file, { readonly: true, fileMustExist: true });
  const catalog = loadProductionFishingCatalog(drizzle(sqlite));
  sqlite.close();
  const { ecology, rods, hooks } = catalog;

  const setups: {
    label: string;
    rod?: string;
    hook?: string;
    baitId?: string;
  }[] = [
    { label: "starter" },
    { label: "bread-barbed", baitId: "bread-ball", hook: "barbed-hook" },
    { label: "bread-retention", baitId: "bread-ball", hook: "retention-hook" },
    { label: "merchants-rod", rod: "merchants-rod" },
    { label: "reinforced-rod", rod: "reinforced-rod" },
    { label: "whale-barbed", baitId: "amplified-lure", hook: "barbed-hook" },
    {
      label: "whale-retention",
      baitId: "amplified-lure",
      hook: "retention-hook",
    },
    ...ecology.baits.map(({ id }) => ({ label: id, baitId: id })),
  ];
  const luckCases = [0, 5, 40].map((luck) => ({
    label: `rank-${luck}`,
    bonus: getAptitudeEffects(
      { ...emptyAptitudeRanks, luck },
      {
        ranks: emptyAptitudeRanks,
        direct: emptyAptitudeRanks,
      },
    ).rareRewardBonus,
  }));
  luckCases.push({ label: "engine-cap", bonus: 99 });

  console.log(
    "habitat,setup,depletion,catches,luck,bonus,costBasis,bite,ordinary,hostile,peaceful,xp,gross,baitExpense,net,creature,conditional,perCast,expectedCasts,dry50,dry100,dry500,expectedBaitCost",
  );
  for (const habitat of ecology.habitats) {
    for (const { label, rod, hook, baitId = null } of setups) {
      const bait = baitId === null ? undefined : definitions.get(baitId);
      const costs =
        bait?.type === "fish"
          ? ([
              ["purchased", bait.price!],
              ["self-caught", bait.sellPrice!],
            ] as const)
          : ([[bait ? "purchased" : "none", bait?.price ?? 0]] as const);
      const half = habitat.abundance.halfDepletionCatches;
      for (const [depletion, ordinaryCatches] of [
        ["fresh", 0],
        ["half", half],
        ["heavy", 10 * half],
      ] as const) {
        for (const { label: luck, bonus: luckBonus } of luckCases) {
          const input = {
            habitatId: habitat.id,
            rod: rods.get(rod ?? "simple-fishing-rod")!.effects,
            hook: hooks.get(hook ?? "iron-hook")!.effects,
            baitId,
            ordinaryCatches,
            luckBonus,
          };
          for (const [basis, price] of costs) {
            const { odds, totals, expense, net } = summarize(
              catalog,
              input,
              price,
            );
            for (const {
              creatureId,
              conditionalProbability,
              probability,
            } of odds.outcomes) {
              const dry = (casts: number) =>
                Math.exp(casts * Math.log1p(-probability));
              console.log(
                [
                  habitat.id,
                  label,
                  depletion,
                  ordinaryCatches,
                  luck,
                  luckBonus,
                  basis,
                  odds.biteProbability,
                  totals.ordinary,
                  totals.hostile,
                  totals.peaceful,
                  totals.xp,
                  totals.gross,
                  expense,
                  net,
                  creatureId,
                  conditionalProbability,
                  probability,
                  1 / probability,
                  dry(50),
                  dry(100),
                  dry(500),
                  expense / probability,
                ].join(","),
              );
            }
          }
        }
      }
    }
  }

  // Reproducible fixed-condition draws through the real resolver. The generator
  // for this cross-check is independent of the crypto source used by live casts.
  const random = seededRandom(0x241215);
  const samples = 100_000;
  for (const [habitatId, baitId, hookKey, ordinaryCatches, target] of [
    ["nexaris-spring", "bread-ball", "retention-hook", 0, "murkfin"],
    ["kinetic-reservoir", "magnetic-transistor", "iron-hook", 35, "servo-carp"],
    ["desolate-strait", "frost-goby", "iron-hook", 30, "ghost-kraken"],
    ["spectral-sea", "amplified-lure", "iron-hook", 0, "aether-whale"],
  ] as const) {
    const input = {
      habitatId,
      baitId,
      ordinaryCatches,
      luckBonus: 0,
      rod: rods.get("simple-fishing-rod")!.effects,
      hook: hooks.get(hookKey)!.effects,
    };
    const { odds } = summarize(catalog, input, 0);
    const expected = odds.outcomes.find(
      ({ creatureId }) => target === creatureId,
    )!.probability;
    let bites = 0;
    let hits = 0;
    let retained = 0;
    for (let index = 0; index < samples; index++) {
      const result = resolveFishingCast(ecology, input, random);
      if (result.bait === "preserve") retained++;
      if (result.kind === "empty") continue;
      bites++;
      if (result.creatureId === target) hits++;
    }
    for (const [observed, probability] of [
      [bites, odds.biteProbability],
      [hits, expected],
      [retained, odds.baitPreservationProbability ?? 0],
    ]) {
      const spread = Math.sqrt(samples * probability * (1 - probability));
      assert.ok(
        Math.abs(observed - samples * probability) <= 5 * spread,
        `Seeded cross-check exceeded five standard deviations for ${habitatId}/${target}`,
      );
    }
    process.stderr.write(
      `${habitatId}/${target}, n=${samples}, bites=${bites} (${samples * odds.biteProbability} expected), hits=${hits} (${samples * expected} expected), preserved=${retained}\n`,
    );
  }

  // A single-day policy with finite stock. Hostile handoffs stop the session.
  // Each trial starts fresh with the same equipment and 50 purchased Bread Balls.
  for (const { id: habitatId } of ecology.habitats) {
    const sessionRandom = seededRandom(0x240050);
    const sessions = 500;
    let casts = 0;
    let catchesMade = 0;
    let spent = 0;
    let gross = 0;
    let hostileStops = 0;
    for (let session = 0; session < sessions; session++) {
      let baitRemaining = 50;
      let ordinaryCatches = 0;
      while (baitRemaining > 0) {
        const result = resolveFishingCast(
          ecology,
          {
            habitatId,
            rod: rods.get("simple-fishing-rod")!.effects,
            hook: hooks.get("retention-hook")!.effects,
            baitId: "bread-ball",
            ordinaryCatches,
            luckBonus: 0,
          },
          sessionRandom,
        );
        casts++;
        if (result.bait === "consume") {
          baitRemaining--;
          spent++;
        }
        if (result.kind === "hostile") {
          hostileStops++;
          break;
        }
        if (result.kind === "ordinary") {
          ordinaryCatches++;
          catchesMade++;
          gross += definitions.get(result.creatureId)!.sellPrice!;
        }
      }
    }
    process.stderr
      .write(`${habitatId}/finite-bread, n=${sessions} sessions, casts=${casts}, catches=${catchesMade}, bait spent=${spent}, gross=${gross}, net=${gross - spent * definitions.get("bread-ball")!.price!}, hostile stops=${hostileStops}
`);
  }
}
if (require.main === module) main();
