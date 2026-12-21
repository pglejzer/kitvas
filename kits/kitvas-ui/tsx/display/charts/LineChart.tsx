import type { HTMLAttributes } from 'react';
import { useState } from 'react';
import { cx } from '../../core/cx.ts';
import { withVars } from '../../core/style.ts';
import { ChartTable } from './ChartTable.tsx';
import {
  across,
  anchorOf,
  areaPath,
  type ChartSize,
  type ChartTone,
  height,
  linePath,
  nearestPoint,
  scaleLines,
  spread,
} from './chart.ts';

/** The most labels under the plot; with more points every n-th stays. */
const MOST_LABELS = 5;

export type LineChartProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The accessible name. */
  label: string;
  /** In time order. */
  points: { label: string; value: number }[];
  size?: ChartSize;
  /** Fills under the line. */
  area?: boolean;
  tone?: ChartTone;
  /** How a value is written on the scale, at the end and under the pointer. */
  format?: (value: number) => string;
  /** The lowest value of the scale; default the lowest value of the points. */
  from?: number;
  /** An upright line at the point with that label, with its words at the top. */
  marks?: { at: string; label: string }[];
};

export function LineChart({
  label,
  points,
  size = 'md',
  area,
  tone = 'accent',
  format = String,
  from,
  marks = [],
  className,
  ...rest
}: LineChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const small = size === 'sm';
  const values = points.map((point) => point.value);
  const min = from ?? Math.min(...values);
  const max = Math.max(...values);
  const last = points.length - 1;
  const place = (index: number) => ({
    '--_x': `${across(index, points.length) * 100}%`,
    '--_y': `${height(values[index] ?? min, min, max) * 100}%`,
  });
  const shown = spread(points.length, MOST_LABELS);
  const dots = active === null || active === last ? [last] : [last, active];
  const marked = marks.flatMap((mark) => {
    const index = points.findIndex((point) => point.label === mark.at);
    return index < 0 ? [] : [{ index, label: mark.label }];
  });
  return (
    <div
      {...rest}
      className={cx(
        'kit-line-chart',
        `kit-line-chart--${size}`,
        tone !== 'accent' && `kit-line-chart--${tone}`,
        className,
      )}
    >
      {small ? null : (
        <div className="kit-line-chart__scale" aria-hidden="true">
          {scaleLines(min, max).map((line) => (
            <span key={line.at} className="kit-line-chart__scale-label">
              {format(line.value)}
            </span>
          ))}
        </div>
      )}
      <div
        className="kit-line-chart__plot"
        aria-hidden="true"
        onPointerMove={
          small
            ? undefined
            : (event) => {
                const box = event.currentTarget.getBoundingClientRect();
                setActive(nearestPoint((event.clientX - box.left) / box.width, points.length));
              }
        }
        onPointerLeave={small ? undefined : () => setActive(null)}
      >
        {small
          ? null
          : scaleLines(min, max).map((line) => (
              <span
                key={line.at}
                className="kit-line-chart__rule"
                style={withVars(undefined, { '--_at': `${line.at * 100}%` })}
              />
            ))}
        {marked.map((mark) => (
          <span
            key={mark.index}
            className={cx(
              'kit-line-chart__mark',
              `kit-line-chart__mark--${anchorOf(across(mark.index, points.length))}`,
            )}
            style={withVars(undefined, place(mark.index))}
          >
            <span className="kit-line-chart__mark-label">{mark.label}</span>
          </span>
        ))}
        <svg
          className="kit-line-chart__svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {area ? <path className="kit-line-chart__area" d={areaPath(values, min, max)} /> : null}
          <path className="kit-line-chart__line" d={linePath(values, min, max)} />
        </svg>
        {dots.map((index) => (
          <span
            key={index}
            className="kit-line-chart__dot"
            style={withVars(undefined, place(index))}
          />
        ))}
        {active === null ? null : (
          <span
            className={cx(
              'kit-line-chart__readout',
              `kit-line-chart__readout--${anchorOf(across(active, points.length))}`,
            )}
            style={withVars(undefined, place(active))}
          >
            <span className="kit-line-chart__readout-label">{points[active]?.label}</span>
            {format(values[active] ?? min)}
          </span>
        )}
      </div>
      {small ? null : (
        <div className="kit-line-chart__end" aria-hidden="true">
          <span className="kit-line-chart__end-value" style={withVars(undefined, place(last))}>
            {format(values[last] ?? min)}
          </span>
        </div>
      )}
      {small ? null : (
        <div className="kit-line-chart__axis" aria-hidden="true">
          {shown.map((index) => (
            <span
              key={index}
              className={cx(
                'kit-line-chart__tick',
                index === 0 && 'kit-line-chart__tick--start',
                index === last && 'kit-line-chart__tick--end',
                index !== shown[0] && index !== last && 'kit-line-chart__tick--inner',
              )}
              style={withVars(undefined, place(index))}
            >
              {points[index]?.label}
            </span>
          ))}
        </div>
      )}
      <ChartTable
        label={label}
        rows={points.map((point) => ({ label: point.label, value: format(point.value) }))}
      />
    </div>
  );
}
