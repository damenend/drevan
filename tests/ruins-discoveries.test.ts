import assert from "node:assert/strict";
import { test } from "node:test";
import { ruinsFloors } from "../src/services/ruins-floors";
import {
  generateRuinsDiscoveries,
  isMineralDeposit,
} from "../src/services/ruins-discoveries";
import {
  canMoveInRuins,
  generateRuinsEnemies,
  RUINS_ENTRANCE,
  RUINS_NEXT_FLOOR,
  RUINS_SIZE,
} from "../src/services/ruins-map";

test("discovery placement samples distinct reachable non-reserved tiles", () => {
  const tiles = Array.from({ length: RUINS_SIZE ** 2 }, (_, tile) => tile);
  const reachable = new Set([RUINS_ENTRANCE]);
  for (const from of reachable) {
    for (const tile of tiles) {
      if (canMoveInRuins(from, tile)) reachable.add(tile);
    }
  }

  for (const roll of [0, 0.5, 0.999]) {
    const discoveries = generateRuinsDiscoveries(() => roll);
    assert.deepEqual(
      discoveries.map(({ id }) => id),
      ["gold-cache", "potion-cache"],
    );
    assert.equal(new Set(discoveries.map(({ tile }) => tile)).size, 2);
    for (const { claimed, tile } of discoveries) {
      assert.equal(claimed, false);
      assert.ok(reachable.has(tile));
      assert.notEqual(tile, RUINS_ENTRANCE);
      assert.notEqual(tile, RUINS_NEXT_FLOOR);
    }
  }
  assert.notDeepEqual(
    generateRuinsDiscoveries(() => 0),
    generateRuinsDiscoveries(() => 0.999),
  );
});

test("both current floors place two distinct deposits after enemies and caches", () => {
  const expected = [
    ["copper-deposit", "ferrite-deposit"],
    ["cobalt-deposit", "quartz-deposit"],
  ];
  for (const [index, floor] of ruinsFloors.entries()) {
    for (const roll of [0, 0.5, 0.999]) {
      const occupied = new Set(
        generateRuinsEnemies(() => roll, floor).map(({ tile }) => tile),
      );
      const discoveries = generateRuinsDiscoveries(() => roll, occupied, floor);
      const deposits = discoveries.filter(({ id }) => isMineralDeposit(id));
      assert.deepEqual(
        deposits.map(({ id }) => id),
        expected[index],
      );
      for (const { tile, claimed } of discoveries) {
        assert.ok(floor.walkable.has(tile) && !floor.reserved.has(tile));
        assert.ok(!occupied.has(tile));
        assert.equal(claimed, false);
        occupied.add(tile);
      }
    }
  }
});
