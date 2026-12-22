import cx from "classnames";
import type { PresentedItemEffect } from "../../presentation/equipment-modifiers";

export const statChangeBlockClass = "stat-change";

export function ItemEffect({ effect }: { effect: PresentedItemEffect }) {
  const modifierClass =
    effect.modifier === 0
      ? undefined
      : cx(
          statChangeBlockClass,
          `${statChangeBlockClass}--${effect.modifier > 0 ? "positive" : "negative"}`,
        );
  return (
    <>
      <span
        className={modifierClass}
        aria-hidden={effect.accessibleText ? true : undefined}
      >
        {effect.text}
      </span>
      {effect.accessibleText && (
        <span className="visually-hidden">{effect.accessibleText}</span>
      )}
    </>
  );
}
