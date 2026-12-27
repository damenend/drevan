import {
  describeEquipmentModifier,
  equipmentModifierDisplay,
} from "../../presentation/equipment-modifiers";

const surge = describeEquipmentModifier({
  effect: "arcane_surge_chance_bonus",
  value: 500,
}).text;
const rareFind = describeEquipmentModifier({
  effect: "rare_reward_bonus",
  value: 500,
}).text;

export function EquipmentModifierHelp() {
  return (
    <details className="disclosure disclosure--compact">
      <summary>How equipment bonuses work</summary>
      <ul>
        <li>
          Flat bonuses add to a stat or aptitude rank. +4{" "}
          {equipmentModifierDisplay.luck_rank.label} adds four Luck ranks.
        </li>
        <li>
          Critical Chance and class-passive bonuses add percentage points. For
          example, {surge} raises a 20% Arcane Surge chance to 25%.
        </li>
        <li>
          Rare Find and Potion Healing add a share of the base value. For
          example, {rareFind} raises an eligible 4% drop chance to 4.2%.
        </li>
      </ul>
      <p>
        Caps and rounding affect the final benefit. Class-passive bonuses apply
        to their matching class. See Overview and Aptitudes in The Quarters for
        your current totals.
      </p>
    </details>
  );
}
