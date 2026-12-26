import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { validateRuinsEncounter } from "../src/services/ruins-encounters";
import { generateRuinsDiscoveries } from "../src/services/ruins-discoveries";
import {
  floorOne,
  getSavedRuinsFloor,
  getRuinsFloor,
  ruinsPopulationTiles,
  validateRuinsFloors,
  type RuinsFloor,
} from "../src/services/ruins-floors";
import {
  canMoveInRuins,
  generateRuinsEnemies,
  getRuinsEncounter,
  getRuinsBattleIntroduction,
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

test("Ruins reports use a dedicated WebP per opponent and retain an older name fallback", () => {
  const portraits = new Set<string>();
  for (const { enemyId, enemy, classification, description } of ruinsEnemies) {
    const { enemyPortrait, enemyDescription } = getRuinsBattleIntroduction(
      enemy.name,
    );
    assert.equal(enemyPortrait, `/images/ruins-${enemyId}.webp`);
    assert.equal(enemyDescription, classification ? undefined : description);
    const asset = readFileSync(`${__dirname}/../public${enemyPortrait}`);
    assert.equal(asset.toString("ascii", 8, 12), "WEBP");
    portraits.add(enemyPortrait);
  }
  assert.equal(portraits.size, ruinsEnemies.length);
  assert.deepEqual(
    getRuinsBattleIntroduction("An opponent from an older report"),
    {
      enemyPortrait: "/images/enemy-placeholder.webp",
      enemyDescription: undefined,
    },
  );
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

test("Floor 2 topology reserves checkpoints and fixed interactions from every population", () => {
  const floor = getSavedRuinsFloor("floor-2", 3)!;
  assert.equal(floor.version, 3);
  assert.equal(ruinsPopulationTiles(floor).length, 35);
  assert.equal(
    generateRuinsEnemies(() => 0, getSavedRuinsFloor("floor-2", 2)!).length,
    1,
  );
  assert.equal(floor.walkable.size, 39);
  assert.equal(floor.obstacles.size, 10);
  assert.equal(getSavedRuinsFloor("floor-2", 1)?.walkable.size, 49);
  assert.doesNotThrow(() => validateRuinsFloors());
  for (const [from, blocked] of [
    [2, 3],
    [18, 25],
  ]) {
    assert.equal(canMoveInRuins(from, blocked, floor), false);
    assert.equal(canMoveInRuins(blocked, from, floor), false);
  }

  const withCaches = {
    ...floor,
    population: {
      ...floor.population,
      discoveries: floorOne.population.discoveries,
    },
  };
  const eligible = ruinsPopulationTiles(floor);
  for (let index = 0; index < eligible.length; index++) {
    const random = () => index / eligible.length;
    const enemies = generateRuinsEnemies(random, floor);
    assert.equal(enemies.length, 8);
    assert.equal(new Set(enemies.map(({ tile }) => tile)).size, 8);
    assert.ok(
      enemies.every(({ enemyId }) =>
        Object.hasOwn(floor.population.weights, enemyId),
      ),
    );
    const occupied = new Set(enemies.map(({ tile }) => tile));
    const caches = generateRuinsDiscoveries(random, occupied, withCaches);
    assert.ok(caches.every(({ tile }) => !occupied.has(tile)));
    for (const { tile } of [...enemies, ...caches]) {
      assert.ok(floor.walkable.has(tile));
      assert.ok(!floor.reserved.has(tile));
    }
  }
});

test("Ruins catalog validation rejects unreachable tiles and invalid fixed definitions", () => {
  const floor = getRuinsFloor("floor-2")!;
  const definitions = (candidate: RuinsFloor) => [floorOne, candidate];
  const isolated = [5, 13];
  const blocked = {
    ...floor,
    walkable: new Set(
      [...floor.walkable].filter((tile) => !isolated.includes(tile)),
    ),
    obstacles: new Map([
      ...floor.obstacles,
      ...isolated.map((tile) => [tile, "wall"] as const),
    ]),
  };
  assert.throws(
    () => validateRuinsFloors(definitions(blocked)),
    /unreachable terrain/,
  );
  assert.throws(
    () => validateRuinsFloors(definitions({ ...floor, height: 0 })),
    /invalid dimensions/,
  );
  assert.throws(
    () => validateRuinsFloors([floorOne, floorOne, floor]),
    /invalid identity/,
  );
  assert.throws(
    () =>
      validateRuinsFloors(
        definitions({
          ...floor,
          interactions: [{ id: "supply-locker", tile: 1 }],
        }),
      ),
    /invalid fixed placement/,
  );
  assert.throws(
    () =>
      validateRuinsFloors(
        definitions({
          ...floor,
          reserved: new Set([0, 1, 42]),
        }),
      ),
    /invalid fixed placement/,
  );
  assert.throws(
    () =>
      validateRuinsFloors(
        definitions({
          ...floor,
          stairs: [{ ...floor.stairs[0], arrival: 0 }],
        }),
      ),
    /invalid staircase pair/,
  );
  assert.throws(
    () =>
      validateRuinsFloors(
        definitions({
          ...floor,
          population: {
            weights: floor.population.weights,
            count: 35,
            discoveries: ["gold-cache"],
          },
        }),
      ),
    /invalid population capacity/,
  );
});

test("Ruins population validation requires a known, positive, safe weighted pool", () => {
  const floor = getRuinsFloor("floor-2")!;
  for (const weights of [
    {},
    { hemovore: 0 },
    { hemovore: 1, "unknown-enemy": 0 },
    ...[-1, Infinity, NaN, 0.5, Number.MAX_SAFE_INTEGER].map((weight) => ({
      hemovore: weight,
      "resonance-drone": 1,
    })),
  ]) {
    assert.throws(
      () =>
        validateRuinsFloors([
          floorOne,
          { ...floor, population: { count: 8, weights, discoveries: [] } },
        ]),
      /invalid encounter weights/,
    );
  }
});

test("Ruins encounter validation rejects inconsistent IDs and invalid combat or reward values", () => {
  const definition = getRuinsEncounter("hemovore");
  assert.throws(
    () => validateRuinsEncounter("wrong", definition),
    /Invalid Ruins encounter/,
  );
  for (const enemy of [
    { ...definition.enemy, hp: 0 },
    { ...definition.enemy, speed: Infinity },
    { ...definition.enemy, criticalChanceBonus: NaN },
  ]) {
    assert.throws(
      () => validateRuinsEncounter("hemovore", { ...definition, enemy }),
      /Invalid Ruins encounter/,
    );
  }
  assert.throws(
    () =>
      validateRuinsEncounter("hemovore", {
        ...definition,
        goldReward: { min: 2, max: 1 },
      }),
    /Invalid Ruins encounter/,
  );
});

test("Floor 2 v4 reserves the boss and rolls each optional encounter independently", () => {
  const floor = getSavedRuinsFloor("floor-2", 4)!;
  assert.equal(floor.version, 4);
  assert.equal(ruinsPopulationTiles(floor).length, 34);
  for (const [rare, elite, expected] of [
    [0.099, 0.349, ["phasebound-wraith", "ferrite-overseer"]],
    [0.099, 0.35, ["phasebound-wraith"]],
    [0.1, 0.349, ["ferrite-overseer"]],
    [0.1, 0.35, []],
  ] as const) {
    const rolls = [...Array<number>(16).fill(0.999), rare, elite];
    const enemies = generateRuinsEnemies(() => rolls.shift() ?? 0.999, floor);
    assert.equal(new Set(enemies.map(({ tile }) => tile)).size, enemies.length);
    assert.deepEqual(
      enemies.find(({ tile }) => tile === 48),
      {
        tile: 48,
        enemyId: "containment-architect",
      },
    );
    assert.ok(
      enemies
        .slice(0, 8)
        .every(
          ({ tile, enemyId }) =>
            !floor.reserved.has(tile) &&
            Object.hasOwn(floor.population.weights, enemyId),
        ),
    );
    assert.deepEqual(
      enemies.slice(9).map(({ enemyId }) => enemyId),
      expected,
    );
  }
});
