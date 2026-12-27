import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classWeapons,
  materials,
  ruinsEquipment,
  salvagerCharm,
  WARDEN_SEAL,
} from "../src/db/ruins-loot-catalog";
import { rollRuinsLoot } from "../src/services/ruins-loot";

test("Scavenger entries roll independently and an exact cutoff misses", () => {
  const rolls = [
    0.2, 0.299, 0.25, 0.149, 0.99, 0.99, 0.99, 0.99, 0.99, 0.05, 0.049, 0.01,
    0.009, 0.06,
  ];
  assert.deepEqual(
    rollRuinsLoot("vault-scavenger", () => rolls.shift()!),
    [
      { item: "Metal Scraps", quantity: 1 },
      { item: "Shattered Alloy", quantity: 1 },
      { item: "Armor +2", quantity: 1 },
      { item: "Armor +3", quantity: 1 },
    ],
  );
  assert.deepEqual(rolls, []);
  assert.deepEqual(
    rollRuinsLoot("vault-scavenger", () => 0.99),
    [],
  );
  assert.equal(
    rollRuinsLoot("vault-scavenger", () => 0.199)[0]?.item,
    "Lesser Potion",
  );
});

test("Warden can drop every material and its weapons, armor, and seal", () => {
  assert.deepEqual(
    rollRuinsLoot("alloy-warden", () => 0),
    [
      ...materials.map(({ name }) => name),
      "Sword +3",
      "Armor +3",
      "Sword +4",
      "Armor +4",
      WARDEN_SEAL,
    ].map((item) => ({ item, quantity: 1 })),
  );
});

test("Sentinel weapon rolls are independent and the Scavenger charm has its own cutoff", () => {
  const rolls = [0.039, 0.04, 0.039, 0.06];
  assert.deepEqual(
    rollRuinsLoot("fractured-sentinel", () => rolls.shift()!),
    [classWeapons[0], classWeapons[2]].map(({ name }) => ({
      item: name,
      quantity: 1,
    })),
  );
  assert.deepEqual(rolls, []);
  const charmRolls = [...Array<number>(13).fill(0.99), 0.059];
  assert.deepEqual(
    rollRuinsLoot("vault-scavenger", () => charmRolls.shift()!),
    [{ item: salvagerCharm.name, quantity: 1 }],
  );
});
test("Scavenger equipment is limited to the +2 and +3 tiers", () => {
  assert.deepEqual(
    rollRuinsLoot("vault-scavenger", () => 0).filter(({ item }) =>
      ruinsEquipment.some(({ name }) => name === item),
    ),
    ["Sword +2", "Armor +2", "Sword +3", "Armor +3"].map((item) => ({
      item,
      quantity: 1,
    })),
  );
});

test("Special drops use exclusive tables and respect the established Luck cap", () => {
  assert.deepEqual(
    rollRuinsLoot("phasebound-wraith", () => 0.999),
    [{ item: "Phaseglass Shard", quantity: 1 }],
  );
  assert.deepEqual(
    rollRuinsLoot("ferrite-overseer", () => 0.499),
    [{ item: "Overseer's Ferrite", quantity: 1 }],
  );
  assert.deepEqual(
    rollRuinsLoot("ferrite-overseer", () => 0.5, 1),
    [],
  );
  assert.deepEqual(
    rollRuinsLoot("containment-architect", () => 0.149),
    [
      { item: "Architect's Core", quantity: 1 },
      { item: "Architect's Signet", quantity: 1 },
    ],
  );
  assert.deepEqual(
    rollRuinsLoot("containment-architect", () => 0.15, 1),
    [{ item: "Architect's Core", quantity: 1 }],
  );
});

test("Named gear rolls independently at fixed cutoffs on every eligible victory", () => {
  for (const [enemy, gear, chance, earlier] of [
    ["fractured-sentinel", "Vault Runner's Buckle", 0.06, 3],
    ["ferrite-sentinel", "Containment Vest", 0.08, 1],
    ["phasebound-wraith", "Phasewalker Mantle", 0.5, 1],
    ["ferrite-overseer", "Overseer's Counterweight", 0.2, 1],
  ] as const) {
    const roll = (value: number) => {
      const rolls = [...Array<number>(earlier).fill(0), value];
      const rewards = rollRuinsLoot(enemy, () => rolls.shift()!, 1);
      assert.equal(rolls.length, 0);
      assert.ok(rewards.length >= earlier);
      return rewards.filter(({ item }) => item === gear);
    };
    assert.deepEqual(roll(chance), []);
    const victory = [{ item: gear, quantity: 1 }];
    assert.deepEqual(roll(chance - 0.001), victory);
    assert.deepEqual(roll(chance - 0.001), victory);
  }
});
