import type { CharacterClass, items } from "../../src/db/schema";
import {
  getEquipmentColumn,
  getEquipmentRequirement,
} from "../../src/services/inventory/equipment-rules";
import { calculateEquipmentLoadout } from "../../src/services/inventory/equipment-stats";
import {
  getAptitudeEffects,
  type AptitudeRanks,
} from "../../src/services/character/aptitude-effects";
import { getProgression } from "../../src/services/character/progression";
import { clampCurrentHp } from "../../src/services/character/stats";
import type { Combatant } from "../../src/services/combat/battle";

// Offline fixtures assume ownership. Reject impossible sets instead of silently
// including an ineligible modifier in a comparison.
export function fixtureLoadout(
  exp: number,
  klass: CharacterClass,
  gear: readonly (typeof items.$inferSelect)[],
) {
  const slots = new Set<string>();
  for (const item of gear) {
    const slot = getEquipmentColumn(item.type);
    if (
      !slot ||
      slots.has(slot) ||
      getEquipmentRequirement(item, getProgression(exp).level, klass)
    )
      throw new Error("Invalid fixture equipment: " + item.name);
    slots.add(slot);
  }
  return calculateEquipmentLoadout(exp, gear, klass);
}

export function analysisFighter(
  name: string,
  loadout: ReturnType<typeof calculateEquipmentLoadout>,
  ranks: AptitudeRanks,
  hp = loadout.stats.maxHp,
) {
  const {
    stats: { maxHp, ...stats },
    aptitudeGear,
    passive,
  } = loadout;
  const effects = getAptitudeEffects(ranks, aptitudeGear);
  const fighter: Combatant = {
    name,
    ...stats,
    hp: clampCurrentHp(hp, maxHp),
    passive,
    criticalChanceBonus: effects.criticalBonus,
  };
  return { fighter, effects, maxHp };
}
