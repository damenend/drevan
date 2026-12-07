import type { ComponentProps, ReactNode } from "react";
import { ItemFigure } from "./ItemFigure";

export function ItemList({
  headingId,
  children,
}: {
  headingId: string;
  children: ReactNode;
}) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Preserve list semantics in Safari with hidden markers.
    <ul className="item-list" role="list" aria-labelledby={headingId}>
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
    <li className="item-list__entry">
      <ItemFigure item={item} requirements={requirements} />
      <div className="item-list__context">{children}</div>
    </li>
  );
}
