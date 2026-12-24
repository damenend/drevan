import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getRuinsFloor,
  getSavedRuinsFloor,
} from "../src/services/ruins-floors";
import { readExpedition } from "../src/services/ruins-state";
import { emptyRuinsStats } from "../src/services/ruins-summary";

const visit = {
  floorId: "floor-1",
  definitionVersion: 1,
  explored: [0],
  enemies: [],
  discoveries: [],
  completed: false,
};
const state = { version: 1, currentFloor: visit.floorId, floors: [visit] };
const row = {
  ruinsTile: 0,
  ruinsRevision: 1,
  ruinsState: JSON.stringify(state),
  ruinsStats: null,
};

test("new floors use current definitions and saved visits require exact versions", () => {
  for (const [floorId, latest] of [
    ["floor-1", 2],
    ["floor-2", 5],
  ] as const) {
    assert.equal(getRuinsFloor(floorId)?.version, latest);
    for (
      let definitionVersion = 1;
      definitionVersion <= latest;
      definitionVersion++
    ) {
      const saved = {
        ...state,
        currentFloor: floorId,
        floors: [{ ...visit, floorId, definitionVersion }],
      };
      assert.deepEqual(
        readExpedition({ ...row, ruinsState: JSON.stringify(saved) }),
        { kind: "active", ruinsState: saved, ruinsStats: null },
      );
    }
    for (const version of [undefined, null, "1", 0, -1, 1.5, latest + 1, 999])
      assert.equal(getSavedRuinsFloor(floorId, version), undefined);
  }
});

test("only an empty expedition permits entry and all visits must resolve", () => {
  const outside = { ...row, ruinsTile: null, ruinsState: null };
  assert.equal(readExpedition(outside).kind, "outside");
  for (const patch of [
    { ruinsState: null },
    { ruinsTile: null },
    { ruinsTile: 1.5 },
    { ruinsTile: 49 },
    { ruinsRevision: -1 },
    { ruinsRevision: Number.MAX_SAFE_INTEGER },
    { ruinsState: "{" },
    { ruinsState: "null" },
    { ...outside, ruinsState: "null" },
  ])
    assert.equal(readExpedition({ ...row, ...patch }).kind, "unsupported");
  const second = { ...visit, floorId: "floor-2", definitionVersion: 2 };
  for (const invalid of [
    [],
    {},
    { ...state, version: 2 },
    { ...state, currentFloor: undefined },
    { ...state, floors: {} },
    { ...state, floors: [] },
    { ...state, floors: [null] },
    { ...state, floors: [visit, visit] },
    { ...state, floors: [second] },
    { ...state, floors: [visit, { ...second, enemies: null }] },
  ])
    assert.equal(
      readExpedition({ ...row, ruinsState: JSON.stringify(invalid) }).kind,
      "unsupported",
    );
  const floorTwo = { ...state, currentFloor: second.floorId, floors: [second] };
  assert.equal(
    readExpedition({
      ...row,
      ruinsTile: 3,
      ruinsState: JSON.stringify(floorTwo),
    }).kind,
    "unsupported",
  );
});

function readVisits(currentFloor: string, ...floors: unknown[]) {
  return readExpedition({
    ...row,
    ruinsState: JSON.stringify({ ...state, currentFloor, floors }),
  }).kind;
}

test("a recorded bonus requires completion even on a previous floor", () => {
  const floor = getSavedRuinsFloor("floor-1", 2)!;
  const first = {
    ...visit,
    definitionVersion: floor.version,
    explored: [...floor.walkable],
  };
  const second = { ...visit, floorId: "floor-2", definitionVersion: 5 };
  const paid = { ...first, clearBonus: { gold: 50, xp: 60 } };
  assert.equal(readVisits(first.floorId, first), "active");
  assert.equal(readVisits(first.floorId, paid), "unsupported");
  assert.equal(
    readVisits(first.floorId, { ...first, clearBonus: { gold: 0, xp: 0 } }),
    "unsupported",
  );
  assert.equal(readVisits(second.floorId, first, second), "active");
  assert.equal(readVisits(second.floorId, paid, second), "unsupported");
});

test("completed visits allow absent bonuses and only reward floors can record one", () => {
  const clearBonus = { gold: 0, xp: 12 };
  for (const definitionVersion of [1, 2]) {
    const first = { ...visit, definitionVersion, completed: true };
    assert.equal(readVisits(first.floorId, first), "active");
    assert.equal(readVisits(first.floorId, { ...first, clearBonus }), "active");
    assert.equal(
      readVisits(first.floorId, { ...first, clearBonus: { gold: 0, xp: 0 } }),
      "active",
    );
  }
  for (const definitionVersion of [1, 2, 3, 4, 5]) {
    const second = {
      ...visit,
      floorId: "floor-2",
      definitionVersion,
      completed: true,
    };
    assert.equal(readVisits(second.floorId, second), "active");
    assert.equal(
      readVisits(second.floorId, { ...second, clearBonus }),
      "unsupported",
    );
  }
});

test("completed reward floors still require valid bonus amounts and potion data", () => {
  const bonus = {
    gold: 2,
    xp: 1,
    potion: { id: 1, name: "Lesser Potion", image: null, quantity: 1 },
  };
  const read = (clearBonus: unknown) =>
    readVisits(visit.floorId, { ...visit, completed: true, clearBonus });
  assert.equal(read(bonus), "active");
  assert.equal(read({ ...bonus, gold: 2 ** 53 }), "unsupported");
  assert.equal(read({ ...bonus, xp: -1 }), "unsupported");
  assert.equal(read({ ...bonus, potion: {} }), "unsupported");
});

test("malformed placement and claim records cannot reach gameplay", () => {
  const enemy = { tile: 1, enemyId: "vault-scavenger" };
  const cache = { tile: 1, id: "gold-cache", claimed: false };
  for (const patch of [
    { floorId: undefined },
    { floorId: "other" },
    { definitionVersion: undefined },
    { definitionVersion: "1" },
    { explored: null },
    { explored: [-1] },
    { completed: 0 },
    { enemies: [null] },
    { enemies: [{ ...enemy, enemyId: "constructor" }] },
    { enemies: [{ ...enemy, tile: 2 }] },
    { enemies: [enemy, enemy] },
    { enemies: [enemy], discoveries: [cache] },
    { discoveries: [{ ...cache, id: "other" }] },
    { discoveries: [{ ...cache, claimed: 1 }] },
    { discoveries: null },
    { claimedInteractions: ["other"] },
    { claimedInteractions: {} },
  ])
    assert.equal(
      readExpedition({
        ...row,
        ruinsState: JSON.stringify({
          ...state,
          floors: [{ ...visit, ...patch }],
        }),
      }).kind,
      "unsupported",
      JSON.stringify(patch),
    );
});

test("active counters support older snapshots and reject unsafe item and victory data", () => {
  const item = { id: 1, name: "Potion", image: null, quantity: 1 };
  const stats = { ...emptyRuinsStats(), itemsAcquired: [item] };
  assert.equal(
    readExpedition({ ...row, ruinsStats: JSON.stringify(stats) }).kind,
    "active",
  );
  for (const patch of [
    { hpLost: -1 },
    { consumablesUsed: [{ ...item, quantity: 2 ** 53 }] },
    { xpGained: 0.1 },
    { levelsGained: 2 ** 53 },
    { itemsAcquired: [{ ...item, rarity: "other" }] },
    { consumablesUsed: [{ ...item, quantity: 0 }] },
    { specialVictories: [{}] },
  ])
    assert.equal(
      readExpedition({
        ...row,
        ruinsStats: JSON.stringify({ ...stats, ...patch }),
      }).kind,
      "unsupported",
    );
});
