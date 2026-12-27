import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APTITUDE_RANK_CAP,
  emptyAptitudeRanks,
  getAptitudeEffects,
  getKoiChance,
  getPotionCapacity,
  getRareDropChance,
  type AptitudeGear,
} from "../src/services/character/aptitude-effects";
import {
  getCriticalThresholds,
  simulateBattle,
} from "../src/services/combat/battle";
import { classPassives } from "../scripts/fixtures/legacy-combat";
import {
  fishingSpecies,
  rollFishingCatch,
} from "../src/services/fishing/legacy";
import { rollRuinsLoot } from "../src/services/ruins/loot";

const noGear: AptitudeGear = {
  ranks: emptyAptitudeRanks,
  direct: emptyAptitudeRanks,
};
const rankEffects = (rank: number) =>
  getAptitudeEffects({ luck: rank, dexterity: rank, endurance: rank }, noGear);

test("each raw aptitude gain is positive and diminishes through the rank cap", () => {
  let previous = [0, 0, 0];
  let previousGains = [Infinity, Infinity, Infinity];
  for (let rank = 1; rank <= APTITUDE_RANK_CAP; rank++) {
    const effects = rankEffects(rank);
    const current = [
      effects.rareRewardBonus,
      effects.criticalBonus,
      effects.healingNumerator / effects.healingDenominator,
    ];
    const gains = current.map((value, index) => value - previous[index]);
    gains.forEach((gain, index) =>
      assert.ok(gain > 0 && gain < previousGains[index]),
    );
    previous = current;
    previousGains = gains;
  }
});

test("Luck changes the species cutoffs without changing bites or Glassscale's share", () => {
  const { rareRewardBonus } = rankEffects(1);
  const cast = (bite: number, species: number) => {
    const rolls = [bite, species];
    return rollFishingCatch(() => rolls.shift()!, rareRewardBonus);
  };
  const koi = getKoiChance(rareRewardBonus);
  assert.equal(getKoiChance(100), 0.1);
  assert.equal(cast(0.8, 0.999), null);
  assert.equal(cast(0.7999, 0.75 - koi - 0.00001), fishingSpecies.murkfin);
  assert.equal(cast(0.7999, 0.75 - koi), fishingSpecies.glassscale);
  assert.equal(cast(0.7999, 1 - koi - 0.00001), fishingSpecies.glassscale);
  assert.equal(cast(0.7999, 1 - koi), fishingSpecies.astralKoi);
});

test("only eligible Rare rolls change and keep their quantity and exact threshold", () => {
  const bonus = rankEffects(1).rareRewardBonus;
  const baseline = rollRuinsLoot("alloy-warden", () => 0.033);
  const boosted = rollRuinsLoot("alloy-warden", () => 0.033, bonus);
  assert.deepEqual(
    boosted.filter(({ item }) => item !== "Crystallized Aether"),
    baseline,
  );
  assert.deepEqual(
    boosted.find(({ item }) => item === "Crystallized Aether"),
    {
      item: "Crystallized Aether",
      quantity: 1,
    },
  );
  assert.equal(
    rollRuinsLoot(
      "alloy-warden",
      () => getRareDropChance(0.03, bonus),
      bonus,
    ).some(({ item }) => item === "Crystallized Aether"),
    false,
  );
  assert.deepEqual(
    rollRuinsLoot("fractured-sentinel", () => 0.04, bonus),
    [{ item: "Vault Runner's Buckle", quantity: 1 }],
  );
  assert.equal(getRareDropChance(0.08, 20), 0.1);
  assert.equal(getRareDropChance(0.03, 20), 0.06);
  assert.equal(getRareDropChance(1, 20), 1);
});

test("Dexterity only changes the bearing combatant and preserves Precision attribution", () => {
  const { criticalBonus } = rankEffects(1);
  const player = {
    name: "Player",
    hp: 30,
    attackPower: 10,
    defense: 0,
    speed: 5,
    criticalChanceBonus: criticalBonus,
    passive: classPassives.ranged,
  };
  const enemy = {
    name: "Enemy",
    hp: 30,
    attackPower: 10,
    defense: 0,
    speed: 5,
  };
  const hit = (attackRoll: number, criticalRoll: number) => {
    const rolls = [attackRoll, 0, criticalRoll];
    return simulateBattle(player, enemy, 0, {
      random: () => rolls.shift() ?? 0.99,
    }).battleLog.find((entry) => entry.type === "attack");
  };
  const ordinary = hit(0, 0.069);
  const precision = hit(0, 0.1);
  const opposing = hit(0.99, 0.069);
  assert.ok(ordinary?.critical && ordinary.passiveEffects === undefined);
  assert.ok(
    precision?.critical && precision.passiveEffects?.[0].id === "precision",
  );
  assert.equal(opposing?.critical, false);
  assert.deepEqual(getCriticalThresholds(0.2, 0.05), {
    ordinary: 0.25,
    withPrecision: 0.25,
  });
});

test("Endurance rounds exact whole HP once, with separate caps on ranks and direct bonuses", () => {
  for (const [rank, hp] of [
    [0, 10],
    [1, 11],
    [3, 11],
    [4, 12],
    [12, 12],
    [13, 13],
  ]) {
    assert.equal(getPotionCapacity(10, rankEffects(rank)), hp);
  }
  assert.equal(getPotionCapacity(50, rankEffects(9)), 59);
  const ranks = { luck: 40, dexterity: 40, endurance: 40 };
  const extraRanks = { luck: 2, dexterity: 2, endurance: 2 };
  assert.deepEqual(
    getAptitudeEffects(ranks, { ...noGear, ranks: extraRanks }),
    rankEffects(40),
  );
  const direct = { luck: 10_000, dexterity: 6_000, endurance: 10_000 };
  const effects = getAptitudeEffects(ranks, { ranks: extraRanks, direct });
  assert.equal(getPotionCapacity(300, effects), 390);
  assert.equal(
    getPotionCapacity(Number.MAX_SAFE_INTEGER, effects),
    Number.MAX_SAFE_INTEGER,
  );
  assert.equal(getKoiChance(effects.rareRewardBonus), 0.1);
  assert.equal(
    getCriticalThresholds(effects.criticalBonus, 0.05).withPrecision,
    0.25,
  );
});
