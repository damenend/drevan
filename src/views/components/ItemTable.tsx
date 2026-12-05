import cx from "classnames";
import type { ReactNode } from "react";

export function ItemTable<Column extends string>({
  scrollLabel,
  headingId,
  tableClass,
  columns,
  rows,
}: {
  scrollLabel: string;
  headingId: string;
  tableClass?: string;
  columns: readonly ["Item", ...Column[]];
  rows: {
    id: number;
    item: ReactNode;
    values: Record<NoInfer<Column>, ReactNode>;
  }[];
}) {
  const [, ...details] = columns;
  return (
    <div className="table-responsive" data-scroll-label={scrollLabel}>
      {/* Explicit roles preserve the table structure when rows reflow as blocks. */}
      {/* oxlint-disable jsx-a11y/prefer-tag-over-role -- Keep table roles when CSS changes display. */}
      <table
        className={cx("table", "item-table", tableClass)}
        aria-labelledby={headingId}
        role="table"
      >
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th key={column} scope="col" role="columnheader">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(({ id, item, values }) => (
            <tr key={id} role="row">
              <th scope="row" role="rowheader">
                {item}
              </th>
              {details.map((column) => (
                <td key={column} role="cell">
                  <span className="item-table__label" aria-hidden="true">
                    {column}
                  </span>
                  <div className="item-table__value">{values[column]}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
    </div>
  );
}
