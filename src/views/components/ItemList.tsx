import type { EquipmentComparison } from "../../presentation/equipment-comparison";
import { GearPreview } from "./GearPreview";
import type { ComponentProps, ReactNode } from "react";
import { ItemFigure } from "./ItemFigure";

const itemListBlockClass = "item-list";

export function ItemList({
  headingId,
  children,
}: {
  headingId: string;
  children: ReactNode;
}) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Preserve list semantics in Safari with hidden markers.
    <ul className={itemListBlockClass} role="list" aria-labelledby={headingId}>
      {children}
    </ul>
  );
}

export function ItemListEntry({
  item,
  requirements,
  comparison,
  children,
}: Pick<ComponentProps<typeof ItemFigure>, "item" | "requirements"> & {
  comparison?: EquipmentComparison;
  children: ReactNode;
}) {
  return (
    <li className={`${itemListBlockClass}__entry`}>
      <ItemFigure item={item} requirements={requirements} />
      {comparison && <GearPreview item={item.name} comparison={comparison} />}
      <div className={`${itemListBlockClass}__context`}>{children}</div>
    </li>
  );
}
