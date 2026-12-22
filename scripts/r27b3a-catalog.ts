import type { CharacterClass, items } from "../src/db/schema";
import type { EquipmentModifier } from "../src/services/equipment-stats";
import type { RuinsEnemyId } from "../src/services/ruins-encounters";

type Candidate = Pick<
  typeof items.$inferInsert,
  "name" | "level" | "requiredClass" | "rarity" | "price" | "sellPrice"
> & {
  type: "weapon" | "armor" | "accessory";
  equipmentModifiers: EquipmentModifier[];
  drop?: { enemyId: RuinsEnemyId; chance: number };
};

const gear = (
  name: string,
  type: Candidate["type"],
  rarity: NonNullable<Candidate["rarity"]>,
  level: number,
  price: number | null,
  sellPrice: number,
  equipmentModifiers: EquipmentModifier[],
  details: Pick<Candidate, "requiredClass" | "drop"> = {},
): Candidate => ({
  name,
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

// Fixtures inserted only after seeding the disposable balance database.
export const candidateEquipment = [
  gear("Runner's Clasp", "accessory", "common", 8, 85, 40, [
    modifier("speed", 1),
    modifier("max_hp", 2),
  ]),
  gear("Scout Weave", "armor", "uncommon", 15, 210, 100, [
    modifier("speed", 1),
    modifier("defense", 5),
  ]),
  gear("Quicksteel Sabre", "weapon", "uncommon", 20, 320, 150, [
    modifier("speed", 2),
    modifier("attack_power", 5),
  ]),
  gear("Anchor Plate", "armor", "uncommon", 20, 320, 150, [
    modifier("defense", 8),
    modifier("max_hp", 9),
  ]),
  gear("Surveyor Lens", "accessory", "uncommon", 10, 100, 45, [
    modifier("luck_rank", 4),
    modifier("rare_reward_bonus", 500),
  ]),
  gear("Field Medic Loop", "accessory", "uncommon", 10, 100, 45, [
    modifier("endurance_rank", 4),
    modifier("potion_healing_bonus", 400),
  ]),
  gear("Duelist Pin", "accessory", "uncommon", 10, 100, 45, [
    modifier("dexterity_rank", 2),
    modifier("critical_chance_bonus", 200),
  ]),
  gear(
    "Brace Maul",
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
    "weapon",
    "uncommon",
    5,
    75,
    35,
    [
      modifier("attack_power", 2),
      modifier("piercing_shot_penetration_bonus", 800),
    ],
    { requiredClass: "ranged" },
  ),
  gear(
    "Pulse Rod",
    "weapon",
    "uncommon",
    5,
    75,
    35,
    [modifier("attack_power", 2), modifier("arcane_surge_chance_bonus", 500)],
    { requiredClass: "caster" },
  ),
  gear(
    "Brace Keeper",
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
    "armor",
    "rare",
    15,
    null,
    75,
    [modifier("defense", 4), modifier("speed", 2)],
    { drop: { enemyId: "phasebound-wraith", chance: 0.25 } },
  ),
  gear(
    "Overseer's Counterweight",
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
    { drop: { enemyId: "ferrite-overseer", chance: 0.12 } },
  ),
];

export const equipmentAuditLevels = [3, 5, 10, 15, 20, 27, 30, 50, 100];
const classGear = {
  melee: ["Brace Maul", "Brace Keeper"],
  ranged: ["Breach Bow", "Breach Sight"],
  caster: ["Pulse Rod", "Surge Conduit"],
} as const;

export function equipmentAuditBuilds(
  level: number,
  klass: Exclude<CharacterClass, "unaligned">,
) {
  const tier =
    level < 20
      ? [1, 2, 4, 6, 8, 10].filter((unlock) => level >= unlock).length
      : Math.floor(level / 10) + 5;
  const sword = `Sword +${tier}`;
  const armor = `Armor +${tier}`;
  const band = "Wayfarer Band";
  const [weapon, accessory] = classGear[klass];
  const [earlyWeapon, earlyAccessory] =
    klass === "melee"
      ? ["Bulwark Hammer", "Warden Seal"]
      : klass === "ranged"
        ? ["Patrol Longbow", "Salvager Charm"]
        : ["Resonant Staff", "Salvager Charm"];
  const speedWeapon = level >= 20 ? "Quicksteel Sabre" : sword;
  const speedArmor = level >= 15 ? "Scout Weave" : armor;
  return [
    ["shared", [sword, armor, band]],
    ["early-class", [earlyWeapon, armor, band]],
    ["early-loot", [sword, armor, earlyAccessory]],
    ...(level >= 5 ? ([["class-weapon", [weapon, armor, band]]] as const) : []),
    ...(level >= 10
      ? ([
          ["class", [weapon, armor, accessory]],
          ["class-accessory", [sword, armor, accessory]],
          ["speed", [speedWeapon, speedArmor, "Runner's Clasp"]],
          ["signet", [sword, armor, "Architect's Signet"]],
          ["speed-signet", [speedWeapon, speedArmor, "Architect's Signet"]],
          ["luck-gear", [sword, armor, "Surveyor Lens"]],
          ["endurance-gear", [sword, armor, "Field Medic Loop"]],
          ["offense", [sword, armor, "Duelist Pin"]],
          ["floor-1-drop", [sword, armor, "Vault Runner's Buckle"]],
          ["floor-2-drop", [sword, "Containment Vest", band]],
          ["aquatic-defense", [sword, armor, "Grave Steel Gauntlets"]],
        ] as const)
      : []),
    ...(level >= 15
      ? ([
          [
            "rare-speed",
            [speedWeapon, "Phasewalker Mantle", "Architect's Signet"],
          ],
          ["rare-defense", ["Overseer's Counterweight", armor, band]],
          ["speed-armor", [sword, speedArmor, band]],
        ] as const)
      : []),
    ...(level >= 20
      ? ([
          ["speed-weapon", [speedWeapon, armor, band]],
          ["defense", [sword, "Anchor Plate", band]],
          ["aquatic-offense", [sword, armor, "Kraken's Grasp"]],
        ] as const)
      : []),
  ] as const;
}

// Price-only scenario. The current drops and quantities stay fixed.
export const proposedBuyback = new Map([
  ["Dormant Microchip", 6],
  ["Overseer's Ferrite", 25],
]);

// The full build matrix fights isolated opponents. These rows exercise the
// slower live expedition path at representative points in the same matrix.
export function includesEquipmentAuditTrip(
  level: number,
  klass: CharacterClass,
  loadout: string,
  floorTwo: boolean,
) {
  if (level === 3)
    return !floorTwo && ["shared", "early-class"].includes(loadout);
  if (level === 5) return ["shared", "class-weapon"].includes(loadout);
  if (level === 10) {
    if (["shared", "class", "class-accessory"].includes(loadout)) return true;
    return (
      klass === "caster" &&
      [
        "speed",
        "signet",
        "luck-gear",
        "endurance-gear",
        "floor-1-drop",
        "floor-2-drop",
      ].includes(loadout)
    );
  }
  if (klass !== "caster") return false;
  if (level === 15)
    return ["shared", "speed", "rare-defense"].includes(loadout);
  if (level === 20) return ["shared", "speed", "defense"].includes(loadout);
  if (level === 27)
    return [
      "shared",
      "speed",
      "signet",
      "rare-speed",
      "aquatic-offense",
    ].includes(loadout);
  return level === 30 && ["shared", "speed"].includes(loadout);
}
