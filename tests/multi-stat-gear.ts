import type Database from "better-sqlite3";

/** Insert the same two catalog entries into each journey's own database. */
export function insertMultiStatGear(sqlite: Database.Database) {
  const swordModifiers = JSON.stringify([
    { effect: "attack_power", value: 4 },
    { effect: "defense", value: 3 },
    { effect: "speed", value: 2 },
  ]);
  const bandModifiers = JSON.stringify([
    { effect: "max_hp", value: 5 },
    { effect: "endurance_rank", value: 4 },
    { effect: "critical_chance_bonus", value: 300 },
    { effect: "potion_healing_bonus", value: 800 },
  ]);

  sqlite
    .prepare(
      `
    INSERT INTO items (name, description, type, level, required_class, effect,
      effect_value, equipment_modifiers, price, sell_price)
    VALUES ('Test Multi Sword', 'Fixture', 'weapon', 3, 'melee', 'attack_power', 4, ?, 20, 10),
           ('Test Multi Band', 'Fixture', 'accessory', NULL, NULL, NULL, NULL, ?, 20, 10)
  `,
    )
    .run(swordModifiers, bandModifiers);

  const findId = sqlite
    .prepare<[string], number>("SELECT id FROM items WHERE name = ?")
    .pluck();
  return {
    sword: findId.get("Test Multi Sword")!,
    band: findId.get("Test Multi Band")!,
    swordModifiers,
  };
}
