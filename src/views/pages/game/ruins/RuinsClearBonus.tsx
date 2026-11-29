import type { RuinsClearBonus as ClearBonus } from "../../../../services/ruins-summary";
import { formatNumber } from "../../../../utils/format-number";

export function RuinsClearBonus({ bonus }: { bonus: ClearBonus }) {
  const rewards = [
    bonus.gold && `${formatNumber(bonus.gold)} gold`,
    bonus.xp && `${formatNumber(bonus.xp)} XP`,
    bonus.potion &&
      `${formatNumber(bonus.potion.quantity)} × ${bonus.potion.name}`,
  ].filter(Boolean);
  return (
    <p className="callout callout--accent">
      <strong>Floor 1 cleared.</strong>
      {rewards.length > 0 && ` Completion bonus earned: ${rewards.join(", ")}.`}
    </p>
  );
}
