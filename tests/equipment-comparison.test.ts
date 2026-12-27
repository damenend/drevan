import { test } from "node:test";
import assert from "node:assert/strict";
import { compareEquipment } from "../src/presentation/equipment-comparison";
import {
  calculateEquipmentLoadout,
  type EquipmentModifier,
} from "../src/services/inventory/equipment-stats";
import { getLevelStartXp } from "../src/services/character/progression";
import { emptyAptitudeRanks } from "../src/services/character/aptitude-effects";
import type { CharacterClass } from "../src/db/schema";

function gear(
  type: string,
  id: number,
  ...mods: [EquipmentModifier["effect"], number][]
) {
  return {
    type,
    id,
    name: "Piece " + id,
    requirements: [],
    equipmentModifiers: mods.map(([effect, value]) => ({ effect, value })),
  };
}
function character(
  level: number,
  characterClass: CharacterClass,
  ...equippedPieces: ReturnType<typeof gear>[]
) {
  const exp = getLevelStartXp(level);
  const { stats, aptitudeGear, passive } = calculateEquipmentLoadout(
    exp,
    equippedPieces,
    characterClass,
  );
  return {
    ...emptyAptitudeRanks,
    exp,
    characterClass,
    equippedPieces,
    hp: stats.maxHp,
    effectiveStats: stats,
    aptitudeGear,
    passive,
  };
}
function swap(
  player: Parameters<typeof compareEquipment>[0],
  item: Parameters<typeof compareEquipment>[1],
  base: number | null = 10,
) {
  const result = compareEquipment(player, item, () => base);
  assert.ok(result && !result.equipped);
  return {
    ...result,
    totals: Object.fromEntries(
      result.rows.map((row) => [row.label, [row.current, row.next]]),
    ),
  };
}
const band = gear("accessory", 1, ["max_hp", 5]);
const bow = gear("weapon", 2, ["attack_power", 3]);
const charm = gear("accessory", 3, ["attack_power", 2]);
test("single-slot previews use independent snapshots and preserve current HP", () => {
  const empty = character(4, "unaligned");
  assert.deepEqual(swap(empty, band).totals, { "Max HP": ["34", "39"] });
  assert.equal(swap(empty, band).hpLoss, undefined);
  const player = character(4, "ranged", bow, band),
    original = structuredClone(player);
  const change = swap(player, charm);
  assert.deepEqual(change.totals, {
    "Attack Power": ["16", "18"],
    "Max HP": ["39", "34"],
  });
  assert.deepEqual(change.hpLoss, { from: 39, to: 34 });
  for (const hp of [25, 34])
    assert.equal(swap({ ...player, hp }, charm).hpLoss, undefined);
  const noPotion = () => null;
  assert.deepEqual(compareEquipment(player, band, noPotion), {
    equipped: true,
  });
  assert.equal(
    compareEquipment(
      player,
      { ...charm, requirements: [{ met: false }] },
      noPotion,
    ),
    undefined,
  );
  assert.equal(
    compareEquipment(player, gear("fishing-rod", 4), noPotion),
    undefined,
  );
  assert.ok(
    swap(player, { ...band, id: 4 }).rows.every((r) => r.direction === "same"),
  );
  assert.deepEqual(player, original);
});
test("legacy and complete lists use catalog totals rather than item labels", () => {
  const p = character(4, "unaligned", gear("weapon", 1, ["attack_power", 2]));
  assert.deepEqual(
    swap(p, {
      id: 4,
      type: "weapon",
      name: "Sword +3",
      effect: "attack_power",
      effectValue: 3,
      requirements: [],
    }).totals,
    { "Attack Power": ["15", "16"] },
  );
  const armor = character(20, "unaligned", gear("armor", 1, ["defense", 10]));
  assert.deepEqual(
    swap(armor, {
      ...gear("armor", 2, ["defense", 5], ["speed", 1]),
      effect: "defense",
      effectValue: 10,
    }).rows.map((r) => r.change),
    ["−5 Defense", "+1 Speed"],
  );
});
test("only the active passive changes and retained pieces still count across caps", () => {
  const key = "piercing_shot_penetration_bonus";
  const breach = gear("weapon", 5, ["attack_power", 3], [key, 800]);
  const ranger = character(5, "ranged", bow);
  assert.deepEqual(swap(ranger, breach).totals, {
    "Attack Power": ["17", "17"],
    "Armor Penetration": ["25%", "33%"],
  });
  assert.equal(
    swap(ranger, breach).rows[0].change,
    "+8 percentage points of Armor Penetration",
  );
  const stacked = character(5, "ranged", bow, gear("armor", 4, [key, 2200]));
  assert.deepEqual(swap(stacked, breach).totals["Armor Penetration"], [
    "47%",
    "50%",
  ]);
  assert.deepEqual(
    swap(character(5, "ranged", breach, stacked.equippedPieces[1]), bow).totals[
      "Armor Penetration"
    ],
    ["50%", "47%"],
  );
  assert.deepEqual(swap(character(5, "unaligned", bow), breach).totals, {
    "Attack Power": ["17", "17"],
  });
  for (const [job, effect, label, start, end] of [
    ["melee", "iron_resolve_mitigation_bonus", "Iron Resolve", "10%", "20%"],
    ["caster", "arcane_surge_chance_bonus", "Surge Chance", "20%", "40%"],
  ] as const) {
    const change = swap(
      character(5, job),
      gear("accessory", 6, [effect, 5000]),
    );
    assert.deepEqual(change.totals[label], [start, end]);
    assert.match(change.notes.join(" "), /limited/);
  }
});
test("temporary aptitude limits preserve direct bonuses and healing rounds once", () => {
  const p = character(10, "unaligned");
  const loop = gear(
    "accessory",
    1,
    ["endurance_rank", 4],
    ["potion_healing_bonus", 400],
  );
  const example = swap({ ...p, endurance: 4 }, loop);
  assert.deepEqual(example.totals.Endurance, ["4", "8"]);
  assert.deepEqual(example.totals["Lesser Potion"], ["12 HP", "13 HP"]);
  assert.ok(
    example.rows.some((row) => row.change === "+1 HP per Lesser Potion"),
  );
  const missing = swap({ ...p, endurance: 4 }, loop, null);
  assert.equal(missing.totals["Lesser Potion"], undefined);
  assert.deepEqual(missing.totals["Potion Healing"], ["12%", "21.143%"]);
  const capped = swap({ ...p, endurance: 40 }, loop);
  assert.deepEqual(capped.totals, {
    Endurance: ["40", "40"],
    "Potion Healing": ["26.087%", "30%"],
    "Lesser Potion": ["13 HP", "13 HP"],
  });
  assert.match(capped.notes.join(" "), /Direct Potion Healing/);
  const combo = gear(
    "accessory",
    2,
    ["luck_rank", 4],
    ["rare_reward_bonus", 500],
    ["dexterity_rank", 2],
    ["critical_chance_bonus", 2300],
  );
  const effects = swap({ ...p, luck: 39 }, combo);
  assert.deepEqual(effects.totals, {
    Luck: ["39", "40"],
    "Rare Find": ["66.477%", "71.667%"],
    Dexterity: ["0", "2"],
    "Critical Chance": ["5%", "25%"],
  });
});
