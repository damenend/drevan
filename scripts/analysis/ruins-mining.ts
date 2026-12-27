import assert from "node:assert/strict";
import { mineralDeposits, shovel } from "../../src/db/ruins-mining-catalog";
import {
  generateRuinsDiscoveries,
  isMineralDeposit,
} from "../../src/services/ruins/discoveries";
import {
  getSavedRuinsFloor,
  isRuinsTile,
  ruinsFloors,
} from "../../src/services/ruins/floors";
import {
  generateRuinsEnemies,
  getRuinsEncounter,
} from "../../src/services/ruins/map";
import { seededRandom } from "../fixtures/seeded-random";

const seedBase = 28_000;
const visits = 10_000;
const expected = [
  {
    tiles: 49,
    ordinary: 12,
    ids: ["copper-deposit", "ferrite-deposit"],
    previous: 1,
  },
  {
    tiles: 39,
    ordinary: 8,
    ids: ["cobalt-deposit", "quartz-deposit"],
    previous: 4,
  },
];
if (require.main === module) {
  const floors = ruinsFloors.map((floor, index) => {
    const { ids, tiles, ordinary, previous } = expected[index];
    const historical = getSavedRuinsFloor(floor.id, previous)!;
    assert.equal(floor.walkable.size, tiles);
    assert.deepEqual(floor.population.weights, historical.population.weights);
    assert.deepEqual(floor.optionalEncounters, historical.optionalEncounters);
    assert.deepEqual(floor.boss, historical.boss);
    const specials = { rare: 0, elite: 0, both: 0, boss: 0 };
    for (let seed = seedBase; seed < seedBase + visits; seed++) {
      const random = seededRandom(seed);
      const enemies = generateRuinsEnemies(random, floor);
      const oldRandom = seededRandom(seed);
      const oldEnemies = generateRuinsEnemies(oldRandom, historical);
      assert.deepEqual(enemies, oldEnemies);
      const occupied = new Set(enemies.map(({ tile }) => tile));
      const discoveries = generateRuinsDiscoveries(random, occupied, floor);
      const caches = discoveries.filter(({ id }) => !isMineralDeposit(id));
      assert.deepEqual(
        caches,
        generateRuinsDiscoveries(oldRandom, occupied, historical),
      );
      const deposits = discoveries.filter(({ id }) => isMineralDeposit(id));
      assert.deepEqual(deposits.map(({ id }) => id).sort(), [...ids].sort());
      const actors = [...enemies, ...discoveries];
      assert.equal(new Set(actors.map(({ tile }) => tile)).size, actors.length);
      const classification = enemies.map(
        ({ enemyId }) => getRuinsEncounter(enemyId).classification,
      );
      assert.equal(classification.filter((value) => !value).length, ordinary);
      const rare = classification.filter((value) => value === "Rare").length;
      const elite = classification.filter((value) => value === "Elite").length;
      const boss = classification.filter((value) => value === "Boss").length;
      assert.ok(rare <= 1 && elite <= 1);
      assert.equal(boss, index);
      specials.rare += rare;
      specials.elite += elite;
      specials.both += rare * elite;
      specials.boss += boss;
      for (const actor of actors) {
        assert.ok(isRuinsTile(floor, actor.tile));
        assert.ok(
          !floor.reserved.has(actor.tile) ||
            ("enemyId" in actor &&
              actor.tile === floor.boss?.tile &&
              actor.enemyId === floor.boss.enemyId),
        );
      }
    }
    const materials = floor.population.discoveries
      .filter(isMineralDeposit)
      .map((id) => {
        const { material, quantity } = mineralDeposits[id];
        return {
          name: material.name,
          quantity,
          buybackGold: quantity * material.sellPrice,
        };
      });
    return {
      floor: floor.id,
      version: floor.version,
      tiles,
      ordinary,
      specials,
      materials,
      quantity: materials.reduce((sum, item) => sum + item.quantity, 0),
      buybackGold: materials.reduce((sum, item) => sum + item.buybackGold, 0),
    };
  });
  console.log(
    JSON.stringify(
      {
        seedBase,
        visitsPerFloor: visits,
        shovelGold: shovel.price,
        floors,
        maximumQuantity: floors.reduce((sum, floor) => sum + floor.quantity, 0),
        maximumBuybackGold: floors.reduce(
          (sum, floor) => sum + floor.buybackGold,
          0,
        ),
      },
      null,
      2,
    ),
  );
}
