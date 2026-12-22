import cx from "classnames";
import type { describeItemEffects } from "../../presentation/items";

export function ItemEffect({
  effect,
}: {
  effect: ReturnType<typeof describeItemEffects>[number];
}) {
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
