import type { HTMLAttributes } from 'react';
import { useId, useState } from 'react';
import { Skeleton } from '../../feedback/Skeleton/Skeleton.tsx';
import {
  across,
  anchorOf,
  areaClip,
  areaPath,
  type ChartSize,
  type ChartTone,
  height,
  linePath,
  nearestPoint,
  rangeOf,
  safeId,
  scaleLines,
  spread,
} from '../../shared/chart/chart.ts';
import { ChartTable } from '../../shared/chart-table/ChartTable.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';

/** The most labels under the plot; with more points every n-th stays. */
const MOST_LABELS = 5;
const MOST_LABELS_WIDE = 7;

/** The four swatches of the `ribbon` tone from start to end, each with its place along the line. */
const RIBBON = [
  { swatch: 'teal', at: 0 },
  { swatch: 'rose', at: 0.33 },
  { swatch: 'coral', at: 0.66 },
  { swatch: 'copper', at: 1 },
];

export type LineChartProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The accessible name. */
  label: string;
  /** In time order. */
  points: { label: string; value: number }[];
  /** `hero` is the page's one large chart: edge to edge, no scale, a woven area, a value under each label. */
  size?: ChartSize | 'hero';
  /** Fills under the line; `hero` always has it. */
  area?: boolean;
  /** `ribbon` runs the four swatches along the line and its area: for the one loud chart of a page. */
  tone?: ChartTone | 'ribbon';
  /** How a value is written on the scale, at the end and under the pointer. */
  format?: (value: number) => string;
  /** The lowest value of the scale; default the lowest value of the points. */
  from?: number;
  /** An upright line at the point with that label, with its words over the plot, each mark on a row of its own. */
  marks?: { at: string; label: string }[];
  /** A value to compare the line with: a dashed line across the plot with its words, counted in the scale. */
  level?: { value: number; label: string };
  /** A skeleton fills the plot and no value is written, so the chart keeps its height until the numbers come. */
  loading?: boolean | undefined;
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
  level,
  loading,
  className,
  style,
  ...rest
}: LineChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const small = size === 'sm';
  const hero = size === 'hero';
  const ribbon = tone === 'ribbon';
  const woven = hero || (ribbon && area);
  const gradient = `kit-line-${safeId(useId())}`;
  const values = points.map((point) => point.value);
  const { min, max } = rangeOf(values, from, level?.value);
  const levelAt = level ? height(level.value, min, max) : 0;
  const last = points.length - 1;
  const place = (index: number) => ({
    '--_x': `${across(index, points.length) * 100}%`,
    '--_y': `${height(values[index] ?? min, min, max) * 100}%`,
  });
  const shown = spread(points.length, MOST_LABELS);
  // A hero chart also draws the labels of its wider set, which show when the chart itself is
  // wide (56rem); the two sets differ, so each label hides in the width it does not belong to.
  const wide = hero ? spread(points.length, MOST_LABELS_WIDE) : shown;
  const ticks = [...new Set([...shown, ...wide])].sort((a, b) => a - b);
  const pointed = active === null ? [] : [active];
  const dots = hero ? pointed : active === null || active === last ? [last] : [last, active];
  const marked = marks.flatMap((mark) => {
    const index = points.findIndex((point) => point.label === mark.at);
    return index < 0 ? [] : [{ index, label: mark.label }];
  });
  return (
    <div
      {...rest}
      aria-busy={loading || undefined}
      className={cx(
        'kit-line-chart',
        `kit-line-chart--${size}`,
        tone !== 'accent' && `kit-line-chart--${tone}`,
        className,
      )}
      style={withVars(
        style,
        marked.length > 0
          ? { '--_top': `calc(var(--kit-space-16) * ${marked.length} + var(--kit-space-8))` }
          : {},
      )}
    >
      {small || hero ? null : (
        <div className="kit-line-chart__scale" aria-hidden="true">
          {loading
            ? null
            : scaleLines(min, max).map((line) => (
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
          small || loading
            ? undefined
            : (event) => {
                const box = event.currentTarget.getBoundingClientRect();
                setActive(nearestPoint((event.clientX - box.left) / box.width, points.length));
              }
        }
        onPointerLeave={small || loading ? undefined : () => setActive(null)}
      >
        {loading ? (
          <Skeleton shape="block" className="kit-line-chart__hold" />
        ) : (
          <>
            {small || hero
              ? null
              : scaleLines(min, max).map((line) => (
                  <span
                    key={line.at}
                    className="kit-line-chart__rule"
                    style={withVars(undefined, { '--_at': `${line.at * 100}%` })}
                  />
                ))}
            {marked.map((mark, row) => (
              <span
                key={mark.index}
                className={cx(
                  'kit-line-chart__mark',
                  across(mark.index, points.length) >= 0.5 && 'kit-line-chart__mark--end',
                )}
                style={withVars(undefined, { ...place(mark.index), '--_row': row })}
              >
                <span className="kit-line-chart__mark-label">{mark.label}</span>
              </span>
            ))}
            {level ? (
              <span
                className={cx(
                  'kit-line-chart__level',
                  levelAt > 0.5 && 'kit-line-chart__level--under',
                )}
                style={withVars(undefined, { '--_at': `${levelAt * 100}%` })}
              >
                <span className="kit-line-chart__level-label">
                  {`${level.label} ${format(level.value)}`}
                </span>
              </span>
            ) : null}
            {woven ? (
              <div
                className="kit-line-chart__weave"
                style={withVars(undefined, { '--_clip': areaClip(values, min, max) })}
              />
            ) : null}
            <svg
              className="kit-line-chart__svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {ribbon ? (
                <defs>
                  <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="0" x2="100">
                    {RIBBON.map((stop) => (
                      <stop
                        key={stop.swatch}
                        offset={stop.at}
                        className={`kit-line-chart__stop kit-line-chart__stop--${stop.swatch}`}
                      />
                    ))}
                  </linearGradient>
                </defs>
              ) : null}
              {area && !woven ? (
                <path className="kit-line-chart__area" d={areaPath(values, min, max)} />
              ) : null}
              <path
                className="kit-line-chart__line"
                d={linePath(values, min, max)}
                style={
                  ribbon ? withVars(undefined, { '--_stroke': `url(#${gradient})` }) : undefined
                }
              />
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
          </>
        )}
      </div>
      {small || hero ? null : (
        <div className="kit-line-chart__end" aria-hidden="true">
          {loading ? null : (
            <span className="kit-line-chart__end-value" style={withVars(undefined, place(last))}>
              {format(values[last] ?? min)}
            </span>
          )}
        </div>
      )}
      {small ? null : (
        <div className="kit-line-chart__axis" aria-hidden="true">
          {ticks.map((index) => (
            <span
              key={index}
              className={cx(
                'kit-line-chart__tick',
                index === 0 && 'kit-line-chart__tick--start',
                index === last && 'kit-line-chart__tick--end',
                index !== shown[0] && index !== last && 'kit-line-chart__tick--inner',
                !shown.includes(index) && 'kit-line-chart__tick--wide-only',
                !wide.includes(index) && 'kit-line-chart__tick--narrow-only',
              )}
              style={withVars(undefined, place(index))}
            >
              {points[index]?.label}
              {hero && !loading ? (
                <span className="kit-line-chart__tick-value">{format(values[index] ?? min)}</span>
              ) : null}
            </span>
          ))}
        </div>
      )}
      {loading ? null : (
        <ChartTable
          label={label}
          rows={[
            ...points.map((point) => ({ label: point.label, value: format(point.value) })),
            ...(level ? [{ label: level.label, value: format(level.value) }] : []),
          ]}
        />
      )}
    </div>
  );
}
