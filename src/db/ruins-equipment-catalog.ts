import type { items } from "./schema";
import type { EquipmentModifier } from "../services/inventory/equipment-stats";
import type { RuinsEnemyId } from "../services/ruins/encounters";

type NamedEquipment = Pick<
  typeof items.$inferInsert,
  | "name"
  | "description"
  | "level"
  | "requiredClass"
  | "rarity"
  | "price"
  | "sellPrice"
> & {
  type: "weapon" | "armor" | "accessory";
  equipmentModifiers: EquipmentModifier[];
  drop?: { enemyId: RuinsEnemyId; chance: number };
};

const gear = <Name extends string>(
  name: Name,
  description: string,
  type: NamedEquipment["type"],
  rarity: NonNullable<NamedEquipment["rarity"]>,
  level: number,
  price: number | null,
  sellPrice: number,
  equipmentModifiers: EquipmentModifier[],
  details: Pick<NamedEquipment, "requiredClass" | "drop"> = {},
): NamedEquipment & { name: Name } => ({
  name,
  description,
  type,
  rarity,
  level,
  price,
  sellPrice,
  equipmentModifiers,
  ...details,
});

const modifier = (
  effect: EquipmentModifier["effect"],
  value: number,
): EquipmentModifier => ({ effect, value });

// Stable names are shared by the seed, Ruins rewards, and balance audits.
export const namedEquipment = [
  gear(
    "Runner's Clasp",
    "A spring clasp that keeps a runner's pack steady.",
    "accessory",
    "common",
    8,
    85,
    40,
    [modifier("speed", 1), modifier("max_hp", 2)],
  ),
  gear(
    "Scout Weave",
    "Tightly woven armor that bends at the joints.",
    "armor",
    "uncommon",
    15,
    210,
    100,
    [modifier("speed", 1), modifier("defense", 5)],
  ),
  gear(
    "Quicksteel Sabre",
    "A narrow blade balanced for a quick return stroke.",
    "weapon",
    "uncommon",
    20,
    320,
    150,
    [modifier("speed", 2), modifier("attack_power", 5)],
  ),
  gear(
    "Anchor Plate",
    "Dense plates fitted over a padded harness.",
    "armor",
    "uncommon",
    20,
    320,
    150,
    [modifier("defense", 8), modifier("max_hp", 9)],
  ),
  gear(
    "Surveyor Lens",
    "A ground lens that catches traces of buried salvage.",
    "accessory",
    "uncommon",
    10,
    100,
    45,
    [modifier("luck_rank", 4), modifier("rare_reward_bonus", 500)],
  ),
  gear(
    "Field Medic Loop",
    "A wrist loop with graduations for field doses.",
    "accessory",
    "uncommon",
    10,
    100,
    45,
    [modifier("endurance_rank", 4), modifier("potion_healing_bonus", 400)],
  ),
  gear(
    "Duelist Pin",
    "A weighted pin worn by practice hall champions.",
    "accessory",
    "uncommon",
    10,
    100,
    45,
    [modifier("dexterity_rank", 2), modifier("critical_chance_bonus", 200)],
  ),
  gear(
    "Brace Maul",
    "Bands of ferrite brace the haft against heavy blows.",
    "weapon",
    "uncommon",
    5,
    75,
    35,
    [modifier("defense", 4), modifier("iron_resolve_mitigation_bonus", 300)],
    { requiredClass: "melee" },
  ),
  gear(
    "Breach Bow",
    "A bow with a rigid grip and a reinforced draw cable.",
    "weapon",
    "uncommon",
    5,
    75,
    35,
    [
      modifier("attack_power", 3),
      modifier("piercing_shot_penetration_bonus", 800),
    ],
    { requiredClass: "ranged" },
  ),
  gear(
    "Pulse Rod",
    "A copper-bound rod that holds a charge between strikes.",
    "weapon",
    "uncommon",
    5,
    75,
    35,
    [modifier("attack_power", 3), modifier("arcane_surge_chance_bonus", 500)],
    { requiredClass: "caster" },
  ),
  gear(
    "Brace Keeper",
    "A locking clasp that keeps a braced stance steady.",
    "accessory",
    "uncommon",
    10,
    110,
    50,
    [modifier("max_hp", 3), modifier("iron_resolve_mitigation_bonus", 200)],
    { requiredClass: "melee" },
  ),
  gear(
    "Breach Sight",
    "An etched sight aligned to find gaps in armor.",
    "accessory",
    "uncommon",
    10,
    110,
    50,
    [
      modifier("attack_power", 1),
      modifier("piercing_shot_penetration_bonus", 500),
    ],
    { requiredClass: "ranged" },
  ),
  gear(
    "Surge Conduit",
    "A loop of conductors that carries a surge back to the grip.",
    "accessory",
    "uncommon",
    10,
    110,
    50,
    [modifier("attack_power", 1), modifier("arcane_surge_chance_bonus", 500)],
    { requiredClass: "caster" },
  ),
  gear(
    "Vault Runner's Buckle",
    "A snap buckle fitted with a seal from the old vaults.",
    "accessory",
    "uncommon",
    6,
    null,
    30,
    [modifier("endurance_rank", 2), modifier("max_hp", 3)],
    { drop: { enemyId: "fractured-sentinel", chance: 0.06 } },
  ),
  gear(
    "Containment Vest",
    "A quilted vest with panels cut from containment screens.",
    "armor",
    "uncommon",
    8,
    null,
    55,
    [modifier("defense", 5), modifier("max_hp", 6)],
    { drop: { enemyId: "ferrite-sentinel", chance: 0.08 } },
  ),
  gear(
    "Phasewalker Mantle",
    "A mantle of thin plates that shimmer as they move.",
    "armor",
    "rare",
    15,
    null,
    75,
    [modifier("defense", 4), modifier("speed", 2)],
    { drop: { enemyId: "phasebound-wraith", chance: 0.5 } },
  ),
  gear(
    "Overseer's Counterweight",
    "A ferrite weight fitted to a salvaged weapon haft.",
    "weapon",
    "epic",
    15,
    null,
    90,
    [
      modifier("attack_power", 3),
      modifier("defense", 4),
      modifier("max_hp", 8),
    ],
    { drop: { enemyId: "ferrite-overseer", chance: 0.2 } },
  ),
];
