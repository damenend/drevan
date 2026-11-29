import type { ReactNode } from "react";

export function ItemTable({
  scrollLabel,
  headingId,
  tableClass,
  columns,
  children,
}: {
  scrollLabel: string;
  headingId: string;
  tableClass?: string;
  columns: string[];
  children: ReactNode;
}) {
  return (
    <div className="table-responsive" data-scroll-label={scrollLabel}>
      <table
        className={tableClass ? `table ${tableClass}` : "table"}
        aria-labelledby={headingId}
      >
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
