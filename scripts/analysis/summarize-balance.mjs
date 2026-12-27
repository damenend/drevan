import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [balanceFile, journeyFile, dominionFile] = process.argv.slice(2);
assert.ok(
  balanceFile && journeyFile && dominionFile,
  "Provide the balance, journey and Dominion output paths.",
);
const records = (file) =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));
const [
  {
    analysis,
    seedBase,
    fingerprint,
    catalog,
    progression,
    builds,
    comparisons,
    aptitudes,
    fishing,
    expeditions,
  },
] = records(balanceFile);
const journeys = records(journeyFile);

function group(rows, key) {
  const groups = Map.groupBy(rows, key);
  return [...groups.entries()];
}

function round(value) {
  return +value.toFixed(4);
}

function stats(values) {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (fraction) => sorted[Math.ceil(fraction * sorted.length) - 1];
  return [
    round(values.reduce((a, b) => a + b, 0) / values.length),
    at(0.1),
    at(0.5),
    at(0.9),
  ];
}

function itemTotals(entries) {
  const totals = {};
  for (const { name, quantity } of entries)
    totals[name] = (totals[name] ?? 0) + quantity;
  return totals;
}

const buildById = new Map(builds.map((row) => [row.id, row]));
const expeditionsByCohort = group(expeditions, ({ id, policy, allocation }) =>
  analysis?.comparison === "current"
    ? `${id}/${policy}/${allocation}`
    : `${id}/${policy}`,
).map(([cohort, rows]) => {
  const [{ id, allocation, supply }] = rows;
  const names = new Map(catalog.map((item) => [item.name, item]));
  const loot = itemTotals(rows.flatMap((row) => row.itemsAcquired));
  return {
    cohort,
    level: buildById.get(id).level,
    n: rows.length,
    allocation,
    supply,
    clear: rows.filter(
      (row) => row.floors?.[0]?.completed ?? Boolean(row.clearBonus),
    ).length,
    defeat: rows.filter((row) => row.outcome === "defeat").length,
    draw: rows.filter((row) => row.outcome === "draw").length,
    recall: rows.filter((row) => row.outcome === "recall").length,
    actions: stats(rows.map((row) => row.actions)),
    tiles: stats(rows.map((row) => row.tilesExplored)),
    wins: stats(rows.map((row) => row.enemiesDefeated)),
    xp: stats(rows.map((row) => row.xpGained)),
    gold: stats(rows.map((row) => row.goldAcquired)),
    recovery: stats(rows.map((row) => row.recovery)),
    replacementNet: stats(rows.map((row) => row.replacementNet)),
    consumed: stats(rows.map((row) => row.consumed)),
    remaining: stats(rows.map((row) => row.remaining)),
    restocked: rows.filter((row) => row.remaining >= supply).length,
    firstDefeatSeed: rows.find((row) => row.outcome === "defeat")?.seed,
    loot,
    eligibleDropSaleValuePerTrip: round(
      Object.entries(loot).reduce(
        (total, [name, count]) =>
          total + count * (names.get(name)?.sellPrice ?? 0),
        0,
      ) / rows.length,
    ),
  };
});

const sum = (object) => Object.values(object).reduce((a, b) => a + b, 0);
const journeyByStrategy = group(journeys, ({ strategy }) => strategy).map(
  ([strategy, rows]) => {
    const finals = rows.map(({ milestones }) => milestones.at(-1));
    const subtotal = (key) =>
      Object.fromEntries(
        Object.keys(finals[0][key]).map((field) => [
          field,
          round(
            finals.reduce((total, row) => total + row[key][field], 0) /
              rows.length,
          ),
        ]),
      );
    return {
      strategy,
      n: rows.length,
      completed: rows.filter((row) => row.completed).length,
      incomeMean: subtotal("income"),
      expensesMean: subtotal("expenses"),
      countsMean: subtotal("counts"),
      inventorySalesValue: stats(finals.map((row) => row.liquidatableValue)),
      milestones: group(
        rows.flatMap((row) => row.milestones),
        ({ level }) => level,
      ).map(([level, levels]) => ({
        level,
        n: levels.length,
        gold: stats(levels.map((row) => row.gold)),
        xp: stats(levels.map((row) => row.exp)),
        earned: stats(levels.map((row) => sum(row.income))),
        spent: stats(levels.map((row) => sum(row.expenses))),
        fights: stats(levels.map((row) => row.counts.fights)),
        requests: stats(levels.map((row) => row.requests)),
      })),
    };
  },
);

const [header, ...lines] = readFileSync(dominionFile, "utf8")
  .trim()
  .split("\n");
const fields = header.split(",");
const dominion = lines.map((line) =>
  Object.fromEntries(
    line
      .split(",")
      .map((field, index) => [fields[index], index ? Number(field) : field]),
  ),
);
const best = (rows, field) =>
  rows.reduce((a, b) => (b[field] > a[field] ? b : a));
const dominionByBuild = group(
  dominion,
  (row) => `${row.level}/${row.build}`,
).map(([build, rows]) => {
  const reliable = rows.filter(
    ({ samples_win, samples_loss, samples_draw }) =>
      samples_win / (samples_win + samples_loss + samples_draw) >= 0.99,
  );
  return {
    build,
    tiers: rows.length,
    leastDamage: {
      dummy: best(rows, "mean_remaining_hp").dummy,
      hpLost: best(rows, "mean_remaining_hp").mean_damage_received,
    },
    highestReliableDummy: reliable.length
      ? Math.max(...reliable.map(({ dummy }) => dummy))
      : null,
    ...Object.fromEntries(
      [
        "mean_xp",
        "mean_gold",
        "mean_sanctum_net",
        "mean_potion_net",
        "xp_per_attack",
        "sanctum_net_per_attack",
      ].map((field) => [
        field,
        [best(rows, field).dummy, best(rows, field)[field]],
      ]),
    ),
  };
});
const primary = comparisons.filter(
  ({ id, allocation, start, opponent, n }) =>
    n === 10_000 &&
    opponent === "Alloy Warden" &&
    start === "half" &&
    [3, 5, 10].includes(buildById.get(id).level) &&
    ["unspent", "dexterity", "endurance"].includes(allocation),
);
const selectedCombat = primary.map(
  ({
    id,
    allocation,
    n,
    win,
    loss,
    draw,
    win95,
    received,
    hp,
    net,
    criticals,
    playerAttacks,
    passiveFights,
    firstLossSeed,
  }) => ({
    id,
    allocation,
    n,
    win,
    loss,
    draw,
    win95,
    hpLost: received.mean,
    hpMedian: hp.median,
    net,
    criticalRate: round(criticals / playerAttacks),
    passiveFights,
    firstLossSeed,
  }),
);

console.log(
  JSON.stringify(
    {
      schema: {
        distributions: ["mean", "p10", "median", "p90"],
        rates: "fraction unless a field is a count",
        units: "XP, HP, gold, actions and items",
        selectedCombat: "Half HP Alloy Warden",
        dominionBest: ["dummy tier", "value"],
      },
      analysis,
      seedBase,
      fingerprint,
      samples: {
        combatRows: comparisons.length,
        combatBouts: comparisons.reduce((total, row) => total + row.n, 0),
        draws: comparisons.reduce((total, row) => total + row.draw, 0),
        dominionRows: dominion.length,
        expeditions: expeditions.length,
        journeys: journeys.length,
      },
      catalogEquipment: catalog.filter(({ type }) =>
        ["weapon", "armor", "accessory"].includes(type),
      ),
      progression: progression.filter(
        ({ level }) => level <= 10 || [15, 20, 25, 50, 75, 100].includes(level),
      ),
      builds,
      selectedCombat,
      aptitudes,
      fishing,
      expeditionsByCohort,
      dominionByBuild,
      journeyByStrategy,
    },
    null,
    2,
  ),
);
