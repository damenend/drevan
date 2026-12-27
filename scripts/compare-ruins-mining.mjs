import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const paths = process.argv.slice(2);
assert.equal(
  paths.length,
  6,
  "Pass the R2.5 baseline, historical replay, and both pairs of current-definition reports.",
);

const read = (path) =>
  JSON.parse(readFileSync(path, "utf8").trim().split("\n").at(-1));

// Item names remain stable across catalogs initialized on different releases.
const normalize = (value) =>
  JSON.parse(
    JSON.stringify(value, function (key, entry) {
      return key === "id" && typeof this.name === "string" ? undefined : entry;
    }),
  );

const [
  baseline,
  historical,
  floorOneSkip,
  floorOneMine,
  floorTwoSkip,
  floorTwoMine,
] = paths.map(read);
assert.equal(baseline.expeditions.length, 1500);
assert.deepEqual(historical.comparisons, baseline.comparisons);
assert.deepEqual(
  normalize(historical.expeditions),
  normalize(baseline.expeditions),
);
assert.deepEqual(floorOneSkip.comparisons, baseline.comparisons);

function summarize(report) {
  const totals = { exit: 0, recall: 0, defeat: 0, draw: 0, completed: 0 };
  for (const trip of report.expeditions) {
    totals[trip.outcome]++;
    totals.completed += Number(trip.floors[0].completed);
  }
  return totals;
}

function comparePair(skip, mine, yieldByName) {
  assert.ok(skip.expeditions.length > 0);
  assert.equal(mine.expeditions.length, skip.expeditions.length);
  const acquired = Object.fromEntries(
    Object.keys(yieldByName).map((name) => [name, 0]),
  );
  let deposits = 0;
  for (const [
    index,
    { actions, discoveriesMade, itemsAcquired, ...trip },
  ] of mine.expeditions.entries()) {
    const {
      actions: bypassActions,
      discoveriesMade: bypassDiscoveries,
      itemsAcquired: bypassItems,
      ...bypassTrip
    } = skip.expeditions[index];
    assert.deepEqual(trip, bypassTrip);
    const minerals = itemsAcquired.filter(({ name }) =>
      Object.hasOwn(yieldByName, name),
    );
    const otherItems = itemsAcquired.filter(
      ({ name }) => !Object.hasOwn(yieldByName, name),
    );
    assert.deepEqual(otherItems, bypassItems);
    assert.equal(actions - bypassActions, minerals.length);
    assert.equal(discoveriesMade - bypassDiscoveries, minerals.length);
    if (trip.floors[0].completed) assert.equal(minerals.length, 2);
    for (const { name, quantity } of minerals) {
      assert.equal(quantity, yieldByName[name]);
      acquired[name] += quantity;
    }
    deposits += minerals.length;
  }
  return {
    tripsPerPolicy: skip.expeditions.length,
    ...summarize(skip),
    deposits,
    acquired,
  };
}

console.log(
  JSON.stringify(
    {
      historicalFloorOne: {
        trips: historical.expeditions.length,
        ...summarize(historical),
      },
      floorOne: comparePair(floorOneSkip, floorOneMine, {
        "Copper Ore": 2,
        "Ferrite Ore": 2,
      }),
      floorTwo: comparePair(floorTwoSkip, floorTwoMine, {
        "Primal Cobalt": 2,
        "Resonant Quartz": 1,
      }),
    },
    null,
    2,
  ),
);
