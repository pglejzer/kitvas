import { type ComponentPropsWithRef, type ReactNode, useEffect, useRef } from 'react';
import { Checkbox } from '../../input/Checkbox/Checkbox.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';

type Row = Record<string, ReactNode>;

export type TableColumn = {
  id: string;
  label: string;
  align?: 'start' | 'end';
  sortable?: boolean;
  /** Keeps the header for assistive technology only, for a column of actions. */
  hideLabel?: boolean;
  /** The column (head and cells) leaves up to 768 px (`phone`) or up to 1024 px (`tablet`). */
  hideUpTo?: 'phone' | 'tablet';
};

export type TableProps = Omit<ComponentPropsWithRef<'section'>, 'children'> & {
  /** Names the table; it is also the name of the scrolling region. */
  caption: string;
  /** Hides the caption to the eye; assistive technology still reads it. */
  hideCaption?: boolean;
  columns: TableColumn[];
  /** One object per row, keyed by column id. A row with an `id` field keeps its key across sorts. */
  rows: Row[];
  sort?: { column: string; direction: 'asc' | 'desc' };
  onSort?: (column: string) => void;
  /** A first column of checkboxes; the ids are the rows' `id` fields, `rowLabel` names each box. */
  selection?: {
    selected: string[];
    onChange: (ids: string[]) => void;
    rowLabel: (row: Row) => string;
    allLabel?: string;
  };
  /** The `id` of the row that is open beside the table; it is marked as current. */
  currentId?: string;
  /** What stands in place of the rows when there are none. */
  empty?: ReactNode;
};

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** A row's `id` when it has one; otherwise its place in the list. */
const rowKey = (row: Row, index: number): string => {
  const id = row.id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : `row-${index}`;
};

const hideClass = (column: TableColumn) =>
  column.hideUpTo && `kit-table__cell--hide-${column.hideUpTo}`;

export function Table({
  caption,
  hideCaption,
  columns,
  rows,
  sort,
  onSort,
  selection,
  currentId,
  empty,
  className,
  ...rest
}: TableProps) {
  const allRef = useRef<HTMLInputElement>(null);
  const ids = rows.map((row, index) => rowKey(row, index));
  const selected = selection?.selected ?? [];
  const chosen = ids.filter((id) => selected.includes(id)).length;
  const all = ids.length > 0 && chosen === ids.length;
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = chosen > 0 && !all;
  }, [chosen, all]);

  const toggle = (id: string) =>
    selection?.onChange(
      selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id],
    );

  return (
    // The box scrolls sideways, so the keyboard must be able to reach it.
    <section {...rest} className={cx('kit-table', className)} aria-label={caption} tabIndex={0}>
      <table className="kit-table__table">
        <caption className={cx('kit-table__caption', hideCaption && 'kit-visually-hidden')}>
          {caption}
        </caption>
        <thead>
          <tr>
            {selection ? (
              <th scope="col" className="kit-table__head kit-table__select">
                <Checkbox
                  ref={allRef}
                  label={
                    <span className="kit-visually-hidden">
                      {selection.allLabel ?? 'Select all'}
                    </span>
                  }
                  checked={all}
                  onChange={() => selection.onChange(all ? [] : ids)}
                />
              </th>
            ) : null}
            {columns.map((column) => {
              const sorted = sort?.column === column.id ? sort.direction : undefined;
              const ariaSort = column.sortable ? (sorted ? ARIA_SORT[sorted] : 'none') : undefined;
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cx(
                    'kit-table__head',
                    column.align === 'end' && 'kit-table__cell--end',
                    hideClass(column),
                  )}
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      className="kit-table__sort"
                      onClick={() => onSort?.(column.id)}
                    >
                      {column.label}
                      {sorted ? (
                        <Icon name={sorted === 'asc' ? 'arrow-up' : 'arrow-down'} size={12} />
                      ) : null}
                    </button>
                  ) : column.hideLabel ? (
                    <span className="kit-visually-hidden">{column.label}</span>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const id = ids[index] ?? '';
            const current = currentId !== undefined && currentId === id;
            return (
              <tr
                key={id}
                className={cx('kit-table__row', current && 'kit-table__row--current')}
                aria-current={current ? 'true' : undefined}
              >
                {selection ? (
                  <td className="kit-table__cell kit-table__select">
                    <Checkbox
                      label={<span className="kit-visually-hidden">{selection.rowLabel(row)}</span>}
                      checked={selected.includes(id)}
                      onChange={() => toggle(id)}
                    />
                  </td>
                ) : null}
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cx(
                      'kit-table__cell',
                      column.align === 'end' && 'kit-table__cell--end',
                      hideClass(column),
                    )}
                  >
                    {row[column.id]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 && empty ? <div className="kit-table__empty">{empty}</div> : null}
    </section>
  );
}
