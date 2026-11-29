import type { describeItemEffect } from "../../presentation/items";

export function ItemEffect({
  effect,
}: {
  effect: ReturnType<typeof describeItemEffect>;
}) {
  if (!effect) return null;
  const modifierClass =
    effect.modifier > 0
      ? "stat-change stat-change--positive"
      : "stat-change stat-change--negative";
  return (
    <span className={effect.modifier === 0 ? undefined : modifierClass}>
      {effect.text}
    </span>
  );
}
