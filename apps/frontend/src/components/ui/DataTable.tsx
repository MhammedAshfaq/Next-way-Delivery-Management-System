import type { ReactNode } from 'react';

export interface Column<Row> {
  label: string;
  /** Tailwind width classes, such as "w-32". One column without a width takes the space left. */
  width?: string;
  render: (row: Row) => ReactNode;
  /** Names the row for screen readers. Set it on one column. */
  isRowHeader?: boolean;
  align?: 'right';
  /** Keeps the last column, such as the actions, in view while the table scrolls sideways. */
  isPinned?: boolean;
  /** Extra classes for the cells, such as "truncate". */
  className?: string;
  /** Shown on hover, for text that may be cut short. */
  title?: (row: Row) => string | undefined;
}

interface DataTableProps<Row> {
  /** Names the table for screen readers. */
  label: string;
  columns: Column<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string;
  /** Shown inside the table when it has no rows, such as "No users found". */
  emptyText: string;
}

/**
 * The same height for one row or twenty: what is left of the screen after the navbar, tabs, search
 * box, and page summary, and on phones the bottom bar too. Longer lists scroll inside, so the
 * summary stays in view.
 */
const HEIGHT = 'h-[max(20rem,calc(100dvh-26.5rem))] md:h-[max(20rem,calc(100dvh-20.5rem))]';

// Stays in place while the rows scroll. A border would scroll away, so the line is a shadow.
const HEADER =
  'sticky top-0 z-10 bg-surface px-3 py-3 font-semibold shadow-[inset_0_-1px_var(--color-line)] first:pl-5 last:pr-5';
const CELL = 'px-3 py-2.5 align-middle first:pl-5 last:pr-5';
/** The line on its left shows that columns continue behind it, until the table (60rem) fits. */
const PINNED =
  'sticky right-0 bg-surface @max-[60rem]:shadow-[inset_1px_0_var(--color-line)]';
const PINNED_HEADER = 'right-0 z-20 @max-[60rem]:shadow-[inset_1px_-1px_var(--color-line)]';

/**
 * A list with columns. Use it with SearchField and Pagination. On phones and in narrow windows,
 * where the columns do not fit, the table scrolls sideways.
 */
export function DataTable<Row>({
  label,
  columns,
  rows,
  getRowKey,
  emptyText,
}: DataTableProps<Row>) {
  return (
    <div className="@container">
      <div className={`overflow-auto rounded-lg border border-line bg-surface ${HEIGHT}`}>
        <table aria-label={label} className="w-full min-w-[60rem] table-fixed text-left text-sm">
          <thead className="text-muted">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className={`${HEADER} ${column.width ?? ''} ${column.align === 'right' ? 'text-right' : ''} ${column.isPinned ? PINNED_HEADER : ''}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length}>
                  {/* As wide as the visible part, so the text is centered on a phone too. */}
                  <p className="sticky left-0 w-[calc(100cqw-2px)] px-5 py-12 text-center text-base text-muted">
                    {emptyText}
                  </p>
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={getRowKey(row)} className="text-body">
                {columns.map((column) => (
                  <Cell key={column.label} column={column} row={row} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Cell<Row>({ column, row }: { column: Column<Row>; row: Row }) {
  const className = `${CELL} ${column.align === 'right' ? 'text-right' : ''} ${column.isPinned ? PINNED : ''} ${column.className ?? ''}`;
  if (column.isRowHeader) {
    return (
      <th scope="row" title={column.title?.(row)} className={className}>
        {column.render(row)}
      </th>
    );
  }
  return (
    <td title={column.title?.(row)} className={className}>
      {column.render(row)}
    </td>
  );
}
