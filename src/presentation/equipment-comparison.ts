import { LESSER_POTION } from "../db/ruins-loot-catalog";
import type { AuthenticatedPlayer } from "../middleware/auth";
import {
  APTITUDE_RANK_CAP,
  effectiveRank,
  getAptitudeEffects,
  getPotionCapacity,
  MAX_HEALING_BONUS_BPS,
  type Aptitude,
} from "../services/character/aptitude-effects";
import {
  getCriticalThresholds,
  MAX_CRITICAL_CHANCE,
} from "../services/combat/battle";
import { clampCurrentHp, MAX_ATTACK_POWER } from "../services/character/stats";
import {
  classPassiveModifiers,
  type ClassPassive,
} from "../services/character/class-passives";
import { getEquipmentColumn } from "../services/inventory/equipment-rules";
import {
  calculateEquipmentLoadout,
  directModifiers,
  normalizeEquipmentModifiers,
  type EquipmentEffects,
  type DirectModifier,
} from "../services/inventory/equipment-stats";
import { formatNumber } from "../utils/format-number";
import { equipmentModifierDisplay as labels } from "./equipment-modifiers";

type Piece = EquipmentEffects & { id: number; name: string; type: string };
type Character = Pick<
  AuthenticatedPlayer,
  | "exp"
  | "hp"
  | "characterClass"
  | "effectiveStats"
  | "aptitudeGear"
  | "passive"
  | Aptitude
> & { equippedPieces: readonly Piece[] };
type Row = {
  label: string;
  current: string;
  next: string;
  change: string;
  direction: "gain" | "loss" | "same";
};
export type EquipmentComparison =
  | { equipped: true }
  | {
      equipped: false;
      replacement?: string;
      rows: Row[];
      notes: string[];
      hpLoss?: { from: number; to: number };
    };

function passiveRate(passive: ClassPassive) {
  switch (passive.id) {
    case "piercing-shot":
      return {
        key: "piercing_shot_penetration_bonus" as const,
        rate: passive.penetration,
        meaning: "Piercing Shot ignores this share of the target’s Defense.",
      };
    case "iron-resolve":
      return {
        key: "iron_resolve_mitigation_bonus" as const,
        rate: passive.damageReduction,
        meaning: "Iron Resolve reduces incoming damage after Defense.",
      };
    case "arcane-surge":
      return {
        key: "arcane_surge_chance_bonus" as const,
        rate: passive.chance,
        meaning: "Arcane Surge can add damage on each attack.",
      };
  }
}

/** Compare one visible row against the same eligible request snapshot, never a cart or a previous preview. */
export function compareEquipment(
  player: Character,
  item: Piece & { requirements: readonly { met: boolean }[] },
  lesserPotionBase: () => number | null,
): EquipmentComparison | undefined {
  if (!getEquipmentColumn(item.type) || item.requirements.some((r) => !r.met))
    return;
  const old = player.equippedPieces.find((p) => p.type === item.type);
  if (old?.id === item.id) return { equipped: true };
  const next = calculateEquipmentLoadout(
    player.exp,
    [...player.equippedPieces.filter((p) => p.type !== item.type), item],
    player.characterClass,
  );
  const affected = new Set(
    [
      ...(old ? normalizeEquipmentModifiers(old) : []),
      ...normalizeEquipmentModifiers(item),
    ].map((m) => m.effect),
  );
  const rows: Row[] = [],
    notes: string[] = [];
  function add(
    label: string,
    current: number,
    after: number,
    unit: "flat" | "points" | "relative" | "hp" = "flat",
    limit?: number,
  ) {
    const percent = unit === "points" || unit === "relative";
    const suffix = percent ? "%" : unit === "hp" ? " HP" : "";
    const total = (n: number) => formatNumber(n) + suffix;
    // Remove floating point noise from rates only. Compare before rounding for display.
    const delta = percent
      ? Number((after - current).toFixed(10))
      : after - current;
    const magnitude = Math.abs(delta);
    const amount = formatNumber(magnitude);
    const signed =
      amount === "0"
        ? delta > 0
          ? "Gain under 0.001"
          : "Loss under 0.001"
        : (delta > 0 ? "+" : "−") + amount;
    if (delta && total(current) === total(after))
      notes.push(label + " totals round to the same displayed value.");
    const change =
      unit === "points"
        ? signed +
          " percentage " +
          (magnitude === 1 ? "point" : "points") +
          " of " +
          label
        : unit === "hp"
          ? signed + suffix + " per " + label
          : signed + suffix + " " + label;
    rows.push({
      label,
      current: total(current),
      next: total(after),
      direction: delta > 0 ? "gain" : delta < 0 ? "loss" : "same",
      change: delta ? change : label + " unchanged",
    });
    if (limit !== undefined && (current === limit || after === limit))
      notes.push(label + " is limited to " + total(limit) + ".");
  }
  for (const effect of Object.keys(directModifiers) as DirectModifier[]) {
    const key = directModifiers[effect];
    if (affected.has(effect))
      add(
        labels[effect].label,
        player.effectiveStats[key],
        next.stats[key],
        "flat",
        key === "attackPower" ? MAX_ATTACK_POWER : Number.MAX_SAFE_INTEGER,
      );
  }
  if (affected.has("speed"))
    notes.push("Speed affects who strikes first and how often you attack.");
  if (player.passive && next.passive) {
    const prior = passiveRate(player.passive),
      future = passiveRate(next.passive);
    if (affected.has(prior.key)) {
      add(
        labels[prior.key].label,
        prior.rate * 100,
        future.rate * 100,
        "points",
        classPassiveModifiers[prior.key].cap / 100,
      );
      notes.push(prior.meaning);
    }
  }
  const before = player.aptitudeGear,
    after = next.aptitudeGear;
  const currentEffects = getAptitudeEffects(player, before);
  const nextEffects = getAptitudeEffects(player, after);
  for (const [key, rank, direct] of [
    ["luck", "luck_rank", "rare_reward_bonus"],
    ["dexterity", "dexterity_rank", "critical_chance_bonus"],
    ["endurance", "endurance_rank", "potion_healing_bonus"],
  ] as const) {
    if (!affected.has(rank) && !affected.has(direct)) continue;
    if (affected.has(rank)) {
      add(
        labels[rank].label,
        effectiveRank(player, before, key),
        effectiveRank(player, after, key),
        "flat",
        APTITUDE_RANK_CAP,
      );
      notes.push(
        labels[rank].label +
          " ranks from gear are temporary. Invested ranks stay the same.",
      );
    }
    if (affected.has(direct)) {
      const unit = key === "dexterity" ? " percentage points" : "% of base";
      notes.push(
        "Direct " +
          labels[direct].label +
          " from gear: " +
          formatNumber(before.direct[key] / 100) +
          unit +
          " → " +
          formatNumber(after.direct[key] / 100) +
          unit +
          ".",
      );
    }
    if (key === "luck") {
      add(
        "Rare Find",
        currentEffects.rareRewardBonus * 100,
        nextEffects.rareRewardBonus * 100,
        "relative",
      );
      notes.push(
        "Rare Find boosts eligible fishing weights and Ruins material chances relative to their base. Individual limits apply.",
      );
    } else if (key === "dexterity") {
      const chance = (bonus: number) =>
        getCriticalThresholds(bonus, 0).ordinary * 100;
      add(
        "Critical Chance",
        chance(currentEffects.criticalBonus),
        chance(nextEffects.criticalBonus),
        "points",
        MAX_CRITICAL_CHANCE * 100,
      );
    } else {
      add(
        "Potion Healing",
        (100 * currentEffects.healingNumerator) /
          currentEffects.healingDenominator,
        (100 * nextEffects.healingNumerator) / nextEffects.healingDenominator,
        "relative",
        MAX_HEALING_BONUS_BPS / 100,
      );
      const base = lesserPotionBase();
      if (base !== null && Number.isSafeInteger(base) && base > 0) {
        add(
          LESSER_POTION,
          getPotionCapacity(base, currentEffects),
          getPotionCapacity(base, nextEffects),
          "hp",
        );
        notes.push(`The ${LESSER_POTION} starts at ${formatNumber(base)} HP.`);
      }
      notes.push(
        "Potion Healing adds a share of base capacity. Missing HP limits actual healing.",
      );
    }
  }
  const hp = clampCurrentHp(player.hp, next.stats.maxHp);
  if (next.stats.maxHp !== player.effectiveStats.maxHp && hp === player.hp)
    notes.push("Current HP stays at " + formatNumber(hp) + ".");
  return {
    equipped: false,
    replacement: old?.name,
    rows: rows.sort(
      (x, y) => Number(x.direction === "same") - Number(y.direction === "same"),
    ),
    notes,
    hpLoss: hp < player.hp ? { from: player.hp, to: hp } : undefined,
  };
}
