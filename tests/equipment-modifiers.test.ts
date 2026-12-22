import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAptitudeEffects,
  getPotionCapacity,
  getRareDropChance,
} from "../src/services/aptitude-effects";
import { getCriticalThresholds } from "../src/services/battle";
import { MAX_ATTACK_POWER } from "../src/services/character-stats";
import {
  calculateEquipmentLoadout,
  normalizeEquipmentModifiers,
} from "../src/services/equipment-stats";

test("an explicit list replaces the legacy effect, including when empty", () => {
  const legacy = { effect: "speed", effectValue: 2 };
  assert.deepEqual(
    calculateEquipmentLoadout(0, [legacy]),
    calculateEquipmentLoadout(0, [
      { ...legacy, equipmentModifiers: [{ effect: "speed", value: 2 }] },
    ]),
  );
  assert.deepEqual(
    normalizeEquipmentModifiers({ ...legacy, equipmentModifiers: [] }),
    [],
  );
  for (const effect of ["heal", "revive", "unsupported"]) {
    assert.deepEqual(
      normalizeEquipmentModifiers({ effect, effectValue: 10 }),
      [],
    );
  }
});

test("explicit modifiers reject invalid amounts, shapes, kinds and repeated kinds", () => {
  for (const equipmentModifiers of [
    {},
    [null],
    [{ effect: "heal", value: 1 }],
    [{ effect: "toString", value: 1 }],
    [{ effect: "speed", value: "1" }],
    [{ effect: "speed", value: -1 }],
    [{ effect: "speed", value: 1.5 }],
    [{ effect: "speed", value: Infinity }],
    [{ effect: "speed", value: Number.MAX_SAFE_INTEGER + 1 }],
    [
      { effect: "speed", value: 1 },
      { effect: "speed", value: 2 },
    ],
  ]) {
    assert.throws(
      () => normalizeEquipmentModifiers({ equipmentModifiers }),
      RangeError,
    );
  }
  assert.throws(
    () => normalizeEquipmentModifiers({ effect: "max_hp", effectValue: -1 }),
    RangeError,
  );
});

test("different equipped pieces stack through existing stat and aptitude caps", () => {
  const value = Number.MAX_SAFE_INTEGER;
  const piece = {
    equipmentModifiers: [
      { effect: "attack_power", value },
      { effect: "max_hp", value },
      { effect: "defense", value },
      { effect: "speed", value },
      { effect: "luck_rank", value },
      { effect: "dexterity_rank", value },
      { effect: "endurance_rank", value },
      { effect: "rare_reward_bonus", value },
      { effect: "critical_chance_bonus", value },
      { effect: "potion_healing_bonus", value },
    ],
  };
  const { stats, aptitudeGear } = calculateEquipmentLoadout(0, [piece, piece]);
  assert.deepEqual(stats, {
    attackPower: MAX_ATTACK_POWER,
    maxHp: value,
    defense: value,
    speed: value,
  });
  assert.deepEqual(aptitudeGear, {
    ranks: { luck: 40, dexterity: 40, endurance: 40 },
    direct: { luck: 10_000, dexterity: 10_000, endurance: 10_000 },
  });
  const effects = getAptitudeEffects(
    { luck: 10, dexterity: 10, endurance: 10 },
    aptitudeGear,
  );
  assert.equal(getPotionCapacity(11, effects), 15);
  assert.equal(getRareDropChance(0.06, effects.rareRewardBonus), 0.1);
  assert.equal(getCriticalThresholds(effects.criticalBonus, 0).ordinary, 0.25);
});
