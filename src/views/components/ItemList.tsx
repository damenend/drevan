import type { ComponentProps, ReactNode } from "react";
import { ItemFigure } from "./ItemFigure";

export const itemListBlockClass = "item-list";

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
  children,
}: Pick<ComponentProps<typeof ItemFigure>, "item" | "requirements"> & {
  children: ReactNode;
}) {
  return (
    <li className={`${itemListBlockClass}__entry`}>
      <ItemFigure item={item} requirements={requirements} />
      <div className={`${itemListBlockClass}__context`}>{children}</div>
    </li>
  );
}
