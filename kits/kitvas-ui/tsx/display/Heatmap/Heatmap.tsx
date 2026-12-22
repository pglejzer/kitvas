import type { HTMLAttributes, KeyboardEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { daysModel, edgeOf, gridModel, moveFocus, stepOf, topOf } from './cells.ts';

type Place = { row: number; column: number };

type HeatmapDay = { date: string; value: number };
type HeatmapGrid = { rows: string[]; columns: string[]; values: number[][] };

export type HeatmapProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> & {
  /** The accessible name. */
  label: string;
  /** An array is a calendar, weeks from Monday up to the latest date; else two lists of names. */
  data: HeatmapDay[] | HeatmapGrid;
  /** How many weeks a calendar shows. */
  weeks?: number;
  /** How a value is written under the pointer. */
  format?: (value: number) => string;
  /** How many strengths there are above zero. */
  steps?: number;
  lessLabel?: string;
  moreLabel?: string;
  /** Called when a cell is pressed; its label is the date or the two names. */
  onSelect?: (cell: { label: string; value: number }) => void;
};

export function Heatmap({
  data,
  weeks,
  label,
  format = String,
  steps = 5,
  lessLabel = 'Less',
  moreLabel = 'More',
  onSelect,
  className,
  ...rest
}: HeatmapProps) {
  const calendar = Array.isArray(data);
  const model = Array.isArray(data)
    ? daysModel(data, weeks)
    : gridModel(data.rows, data.columns, data.values);
  const { cells, keys: names } = model;
  const count = model.columns.length;
  const top = topOf(cells);
  const home: Place = calendar
    ? { row: cells.findLastIndex((line) => line[count - 1]), column: count - 1 }
    : { row: 0, column: 0 };
  const [at, setAt] = useState<Place | undefined>();
  const [tip, setTip] = useState<Place | undefined>();
  const scroll = useRef<HTMLDivElement>(null);
  const current = at ?? home;

  // A calendar opens on its newest week, also when its weeks arrive later.
  useEffect(() => {
    if (calendar && count && scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [calendar, count]);

  const level = (step: number) =>
    step === 0 ? undefined : withVars(undefined, { '--_level': `${(step / steps) * 100}%` });

  const onKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const cell = cells[current.row]?.[current.column];
    if (cell && onSelect && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onSelect(cell);
      return;
    }
    const next = moveFocus(event.key, current, cells);
    if (next === current) return;
    event.preventDefault();
    setAt(next);
    event.currentTarget
      .querySelector<HTMLElement>(`[data-at="${next.row}:${next.column}"]`)
      ?.focus();
  };

  return (
    <div
      {...rest}
      className={cx(
        'kit-heatmap',
        !calendar && 'kit-heatmap--grid',
        onSelect && 'kit-heatmap--press',
        className,
      )}
    >
      <div ref={scroll} className="kit-heatmap__scroll">
        <div
          role="grid"
          aria-label={label}
          className="kit-heatmap__grid"
          style={withVars(undefined, { '--_columns': count })}
          onKeyDown={onKeys}
        >
          <div className="kit-heatmap__head" aria-hidden="true">
            <span />
            {names.columns.map((name, column) => (
              <span key={name} className="kit-heatmap__name">
                {model.columns[column]}
              </span>
            ))}
          </div>
          {cells.map((line, row) => (
            <div key={names.rows[row]} role="row" className="kit-heatmap__row">
              <span className="kit-heatmap__side" aria-hidden="true">
                {model.rows[row]}
              </span>
              {line.map((cell, column) =>
                cell ? (
                  <span
                    key={names.columns[column]}
                    role="gridcell"
                    tabIndex={current.row === row && current.column === column ? 0 : -1}
                    data-at={`${row}:${column}`}
                    aria-label={`${cell.label}: ${format(cell.value)}`}
                    className={cx(
                      'kit-heatmap__cell',
                      cell.value <= 0 && 'kit-heatmap__cell--none',
                    )}
                    style={level(stepOf(cell.value, top, steps))}
                    onFocus={() => {
                      setAt({ row, column });
                      setTip({ row, column });
                    }}
                    onBlur={() => setTip(undefined)}
                    onPointerEnter={() => setTip({ row, column })}
                    onPointerLeave={() => setTip(undefined)}
                    onClick={() => onSelect?.(cell)}
                  >
                    {tip?.row === row && tip.column === column ? (
                      <span
                        className={cx(
                          'kit-heatmap__tip',
                          edgeOf(column, count) && `kit-heatmap__tip--${edgeOf(column, count)}`,
                        )}
                        aria-hidden="true"
                      >
                        <span className="kit-heatmap__tip-label">{cell.label}</span>
                        {format(cell.value)}
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span key={names.columns[column]} role="gridcell" aria-hidden="true" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="kit-heatmap__scale" aria-hidden="true">
        <span>{lessLabel}</span>
        {Array.from({ length: steps + 1 }, (_, step) => `step-${step}`).map((name, step) => (
          <span
            key={name}
            className={cx('kit-heatmap__cell', step === 0 && 'kit-heatmap__cell--none')}
            style={level(step)}
          />
        ))}
        <span>{moreLabel}</span>
      </div>
    </div>
  );
}
