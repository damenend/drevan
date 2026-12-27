import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAptitudeEffects,
  getPotionCapacity,
  getRareDropChance,
} from "../src/services/character/aptitude-effects";
import { getCriticalThresholds } from "../src/services/combat/battle";
import { MAX_ATTACK_POWER } from "../src/services/character/stats";
import {
  calculateEquipmentLoadout,
  normalizeEquipmentModifiers,
} from "../src/services/inventory/equipment-stats";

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

test("passive modifiers aggregate as percentage points for the matching active class only", () => {
  const piece = {
    effect: "speed",
    effectValue: 10,
    equipmentModifiers: [
      { effect: "iron_resolve_mitigation_bonus", value: 300 },
      { effect: "piercing_shot_penetration_bonus", value: 1000 },
      { effect: "arcane_surge_chance_bonus", value: 500 },
    ],
  };
  const vanguard = calculateEquipmentLoadout(0, [piece, piece], "melee");
  assert.equal(vanguard.stats.speed, 5);
  assert.equal(
    vanguard.passive?.id === "iron-resolve" && vanguard.passive.damageReduction,
    0.16,
  );
  const ranger = calculateEquipmentLoadout(
    0,
    [piece, piece, piece],
    "ranged",
  ).passive;
  assert.equal(ranger?.id === "piercing-shot" && ranger.penetration, 0.5);
  const arcanist = calculateEquipmentLoadout(0, [piece], "caster").passive;
  assert.equal(arcanist?.id === "arcane-surge" && arcanist.chance, 0.25);
  const cappedVanguard = calculateEquipmentLoadout(
    0,
    Array(5).fill(piece),
    "melee",
  ).passive;
  assert.equal(
    cappedVanguard?.id === "iron-resolve" && cappedVanguard.damageReduction,
    0.2,
  );
  const cappedArcanist = calculateEquipmentLoadout(
    0,
    Array(5).fill(piece),
    "caster",
  ).passive;
  assert.equal(
    cappedArcanist?.id === "arcane-surge" && cappedArcanist.chance,
    0.4,
  );
  assert.equal(
    calculateEquipmentLoadout(0, [piece], "unaligned").passive,
    undefined,
  );
  assert.deepEqual(
    calculateEquipmentLoadout(
      0,
      [{ equipmentModifiers: [piece.equipmentModifiers[1]] }],
      "caster",
    ).passive,
    calculateEquipmentLoadout(0, [], "caster").passive,
  );
  assert.throws(
    () =>
      normalizeEquipmentModifiers({
        equipmentModifiers: [
          { effect: "arcane_surge_chance_bonus", value: 0.5 },
        ],
      }),
    RangeError,
  );
});
