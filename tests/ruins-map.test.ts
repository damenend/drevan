import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canMoveInRuins,
  generateRuinsEnemies,
  getRuinsEncounter,
  getRuinsEnemyPortrait,
  ruinsEnemies,
  RUINS_ENCOUNTER_WEIGHTS,
  RUINS_ENTRANCE,
  RUINS_NEXT_FLOOR,
} from "../src/services/ruins-map";

test("Floor 1 movement stays inside the seven-by-seven grid without wrapping rows", () => {
  const width = 7;
  for (let from = 0; from < width ** 2; from++) {
    const x = from % width;
    const y = Math.floor(from / width);
    const expected = [
      ...(y > 0 ? [from - width] : []),
      ...(x > 0 ? [from - 1] : []),
      ...(x < width - 1 ? [from + 1] : []),
      ...(y < width - 1 ? [from + width] : []),
    ];
    const destinations = Array.from({ length: width ** 2 }, (_, tile) => tile);
    assert.deepEqual(
      destinations.filter((to) => canMoveInRuins(from, to)),
      expected,
      `neighbors of tile ${from}`,
    );
    for (const invalid of [-1, 0.5, 49, Infinity, NaN]) {
      assert.equal(canMoveInRuins(from, invalid), false);
      assert.equal(canMoveInRuins(invalid, from), false);
    }
  }
});

test("Ruins generation creates a distinct finite population off reserved tiles", () => {
  for (const roll of [0, 0.5, 0.999]) {
    const enemies = generateRuinsEnemies(() => roll);
    assert.equal(enemies.length, 12);
    assert.equal(new Set(enemies.map(({ tile }) => tile)).size, enemies.length);
    assert.ok(enemies.every(({ tile }) => tile !== RUINS_ENTRANCE));
    assert.ok(enemies.every(({ tile }) => tile !== RUINS_NEXT_FLOOR));
  }
  assert.notDeepEqual(
    generateRuinsEnemies(() => 0),
    generateRuinsEnemies(() => 0.999),
  );
});

test("Ruins portraits default for current and historical enemies and accept a dedicated asset", (t) => {
  const fallback = "/images/enemy-placeholder.webp";
  for (const { enemy } of ruinsEnemies) {
    assert.equal(getRuinsEnemyPortrait(enemy.name), fallback);
  }
  assert.equal(
    getRuinsEnemyPortrait("An opponent from an older report"),
    fallback,
  );

  const sentinel = getRuinsEncounter("fractured-sentinel");
  sentinel.portrait = "/images/sentinel-portrait.webp";
  t.after(() => delete sentinel.portrait);
  assert.equal(getRuinsEnemyPortrait(sentinel.enemy.name), sentinel.portrait);
  assert.equal(getRuinsEnemyPortrait("Vault Scavenger"), fallback);
});

test("Ruins generation uses the configured relative weight cutoffs", () => {
  const rolls = [0, 0, 0, 0.6, 0, 0.9, ...Array.from({ length: 18 }, () => 0)];
  const enemies = generateRuinsEnemies(() => rolls.shift() ?? 0);
  assert.deepEqual(
    enemies.slice(0, 3).map(({ enemyId }) => enemyId),
    ["vault-scavenger", "fractured-sentinel", "alloy-warden"],
  );
  assert.deepEqual(RUINS_ENCOUNTER_WEIGHTS, {
    "vault-scavenger": 6,
    "fractured-sentinel": 3,
    "alloy-warden": 1,
  });
});
