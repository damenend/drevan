import cx from "classnames";
import { formatNumber } from "../../utils/format-number";

/** Displays a signed change, using contextual text when a modifier has its own label or unit. */
export function StatChange({
  value,
  text,
  accessibleText,
}: {
  value: number;
  text?: string;
  accessibleText?: string;
}) {
  const blockClass = "stat-change";
  const className =
    value === 0
      ? undefined
      : cx(blockClass, {
          [`${blockClass}--positive`]: value > 0,
          [`${blockClass}--negative`]: value < 0,
        });
  const sign = value > 0 ? "+ " : value < 0 ? "− " : "";

  return (
    <>
      <span
        className={className}
        aria-hidden={accessibleText ? true : undefined}
      >
        {text ?? `${sign}${formatNumber(Math.abs(value))}`}
      </span>
      {accessibleText && (
        <span className="visually-hidden">{accessibleText}</span>
      )}
    </>
  );
}
