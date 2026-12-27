import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getEquipmentColumn,
  getEquipmentRequirement,
  getEquipmentRequirements,
} from "../src/services/inventory/equipment-rules";
import {
  isEmporiumBuybackItem,
  matchesItemCategory,
} from "../src/services/inventory/item-rules";

test("only gear slots apply level and class requirements", () => {
  const unrestricted = { level: null, requiredClass: null };
  for (const [type, column] of [
    ["weapon", "equippedWeaponId"],
    ["armor", "equippedArmorId"],
    ["accessory", "equippedAccessoryId"],
  ]) {
    assert.equal(getEquipmentColumn(type), column);
    assert.deepEqual(
      getEquipmentRequirements({ type, ...unrestricted }, 1, "unaligned"),
      [],
    );
  }
  for (const type of ["consumable", "unknown", "constructor"]) {
    assert.equal(getEquipmentColumn(type), null);
    assert.deepEqual(
      getEquipmentRequirements(
        { type, level: 3, requiredClass: "melee" },
        1,
        "unaligned",
      ),
      [],
    );
  }
  assert.equal(matchesItemCategory("unknown", "other"), true);
});

test("equip feedback reports the first failed mark in display order", () => {
  const gear = { type: "armor", level: 3, requiredClass: "melee" } as const;
  assert.deepEqual(getEquipmentRequirements(gear, 2, "ranged"), [
    { kind: "level", value: 3, met: false },
    { kind: "class", value: "melee", met: false },
  ]);
  assert.equal(getEquipmentRequirement(gear, 2, "ranged"), "level");
  assert.equal(getEquipmentRequirement(gear, 3, "ranged"), "class");
  assert.equal(getEquipmentRequirement(gear, 3, "melee"), null);
});

test("buyback requires a supported catalog type and a positive safe integer price", () => {
  for (const type of ["weapon", "armor", "accessory", "fish", "material"]) {
    assert.equal(isEmporiumBuybackItem({ type, sellPrice: 1 }), true);
  }
  for (const type of [
    "consumable",
    "fishing-rod",
    "fishing-hook",
    "fishing-bait",
    "constructor",
    "unknown",
  ]) {
    assert.equal(isEmporiumBuybackItem({ type, sellPrice: 1 }), false);
  }
  for (const sellPrice of [null, 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(isEmporiumBuybackItem({ type: "weapon", sellPrice }), false);
  }
});
