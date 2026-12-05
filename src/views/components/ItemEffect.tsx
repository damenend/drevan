import cx from "classnames";
import type { describeItemEffect } from "../../presentation/items";

export function ItemEffect({
  effect,
}: {
  effect: ReturnType<typeof describeItemEffect>;
}) {
  if (!effect) return null;
  const blockClass = "stat-change";
  const modifierClass =
    effect.modifier === 0
      ? undefined
      : cx(
          blockClass,
          `${blockClass}--${effect.modifier > 0 ? "positive" : "negative"}`,
        );
  return <span className={modifierClass}>{effect.text}</span>;
}
