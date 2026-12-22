import type { HTMLAttributes, ReactNode } from 'react';
import { useState } from 'react';
import { shares } from '../../shared/chart/chart.ts';
import { ChartTable } from '../../shared/chart-table/ChartTable.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { arcs, groupParts, toneAt } from './round.ts';

/** The drawn size in px of each size; the viewBox is as large, so one unit is one pixel. */
const SIZES = { md: 160, lg: 256 };
/** The ring is this part of its width thick. */
const THICKNESS = 0.14;
/** The gap between two parts, in px. */
const GAP = 2;

export type DonutChartProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> & {
  /** The accessible name. */
  label: string;
  data: { id: string; label: string; value: number }[];
  /** How a value is written in the list, in the middle and in the table. */
  format?: (value: number) => string;
  /** The middle of the ring; default the formatted sum. */
  total?: ReactNode;
  /** The words under the total. */
  totalLabel?: string;
  /** The name of the part that gathers every part after the fourth. */
  otherLabel?: string;
  size?: 'md' | 'lg';
  /** The picked part, for a chart the page controls. */
  selected?: string | undefined;
  defaultSelected?: string | undefined;
  onSelect?: (id: string | undefined) => void;
};

export function DonutChart({
  label,
  data,
  format = String,
  total,
  totalLabel,
  otherLabel = 'Other',
  size = 'md',
  selected,
  defaultSelected,
  onSelect,
  className,
  ...rest
}: DonutChartProps) {
  const [own, setOwn] = useState(defaultSelected);
  const [hovered, setHovered] = useState<string | undefined>();
  const parts = groupParts(data, otherLabel);
  const picked = selected ?? own;
  const shown = parts.find((part) => part.id === (hovered ?? picked));
  const sum = parts.reduce((all, part) => all + part.value, 0);
  const percents = shares(parts.map((part) => part.value));
  const side = SIZES[size];
  const stroke = Math.round(side * THICKNESS);
  const radius = (side - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arc = arcs(
    parts.map((part) => part.value),
    circumference,
    GAP,
  );
  const share = (index: number) => `${Math.round(percents[index] ?? 0)}%`;
  const pick = (id: string) => {
    const next = picked === id ? undefined : id;
    setOwn(next);
    onSelect?.(next);
  };
  const paint = (index: number) =>
    withVars(undefined, { '--_part': `var(--kit-color-${toneAt(index)})` });
  const quiet = (id: string) => shown !== undefined && shown.id !== id;
  return (
    <div {...rest} className={cx('kit-donut-chart', `kit-donut-chart--${size}`, className)}>
      <div className="kit-donut-chart__ring">
        <svg
          className="kit-donut-chart__svg"
          viewBox={`0 0 ${side} ${side}`}
          aria-hidden="true"
          onPointerLeave={() => setHovered(undefined)}
        >
          <g transform={`rotate(-90 ${side / 2} ${side / 2})`}>
            {parts.map((part, index) => {
              const { dash, offset } = arc[index] ?? { dash: 0, offset: 0 };
              return dash > 0 ? (
                <circle
                  key={part.id}
                  className={cx(
                    'kit-donut-chart__part',
                    quiet(part.id) && 'kit-donut-chart__part--quiet',
                  )}
                  style={paint(index)}
                  cx={side / 2}
                  cy={side / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  onPointerEnter={() => setHovered(part.id)}
                  onClick={() => pick(part.id)}
                />
              ) : null;
            })}
          </g>
        </svg>
        <div className="kit-donut-chart__middle" aria-hidden="true">
          <span className="kit-donut-chart__total">
            {shown ? format(shown.value) : (total ?? format(sum))}
          </span>
          {(shown ? shown.label : totalLabel) ? (
            <span className="kit-donut-chart__caption">{shown ? shown.label : totalLabel}</span>
          ) : null}
        </div>
      </div>
      <ul
        className="kit-donut-chart__list"
        aria-label={label}
        onPointerLeave={() => setHovered(undefined)}
      >
        {parts.map((part, index) => (
          <li key={part.id}>
            <button
              type="button"
              className={cx(
                'kit-donut-chart__row',
                quiet(part.id) && 'kit-donut-chart__row--quiet',
              )}
              style={paint(index)}
              aria-pressed={picked === part.id}
              onPointerEnter={() => setHovered(part.id)}
              onClick={() => pick(part.id)}
            >
              <span className="kit-donut-chart__key" aria-hidden="true" />
              <span className="kit-donut-chart__name">{part.label}</span>
              <span className="kit-donut-chart__figures">
                <span>{format(part.value)}</span>
                <span className="kit-donut-chart__share">{share(index)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ChartTable
        label={label}
        rows={parts.map((part, index) => ({
          label: part.label,
          value: `${format(part.value)}, ${share(index)}`,
        }))}
      />
    </div>
  );
}
