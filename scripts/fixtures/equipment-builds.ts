import type { CharacterClass } from "../../src/db/schema";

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
    ...(level === 5 && klass !== "melee"
      ? ([
          ["original-class-weapon", [`${weapon} (proposal)`, armor, band]],
        ] as const)
      : []),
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
          ["rare-armor", [sword, "Phasewalker Mantle", band]],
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
  if (level === 5)
    return ["shared", "class-weapon", "original-class-weapon"].includes(
      loadout,
    );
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
    return ["shared", "speed", "rare-armor", "rare-defense"].includes(loadout);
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
