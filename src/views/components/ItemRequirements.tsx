import cx from "classnames";
import { formatCharacterClass } from "../../presentation/characters";
import type { getEquipmentRequirements } from "../../services/inventory/equipment-rules";
import { formatNumber } from "../../utils/format-number";

export type ItemRequirement = ReturnType<
  typeof getEquipmentRequirements
>[number];

export function ItemRequirements({
  requirements,
}: {
  requirements: readonly ItemRequirement[];
}) {
  if (requirements.length === 0) return null;
  const blockClass = "item-requirement";

  return (
    <div className="item-requirements">
      <span>Requirements</span>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Preserve list semantics in Safari with hidden markers. */}
      <ul role="list" aria-label="Equipment requirements">
        {requirements.map(({ kind, value, met }) => (
          <li
            key={kind}
            className={cx(blockClass, {
              [`${blockClass}--met`]: met,
              [`${blockClass}--unmet`]: !met,
            })}
          >
            <span aria-hidden="true">{met ? "✓" : "✕"}</span>{" "}
            {kind === "level"
              ? `Level ${formatNumber(value)}`
              : formatCharacterClass(value)}
            <span className="visually-hidden">
              {met ? " — requirement met" : " — requirement not met"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
