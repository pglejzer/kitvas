import type { HTMLAttributes } from 'react';
import { useState } from 'react';
import {
  anchorOf,
  barAt,
  barHeight,
  type ChartSize,
  type ChartTone,
  MANY_BARS,
  showsValue,
  spread,
} from '../../shared/chart/chart.ts';
import { ChartTable } from '../../shared/chart-table/ChartTable.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';

export type BarChartProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The accessible name. */
  label: string;
  /** The base is always 0. */
  bars: { label: string; value: number; current?: boolean }[];
  size?: ChartSize;
  tone?: ChartTone;
  /** How a value is written over a bar and under the pointer. */
  format?: (value: number) => string;
};

export function BarChart({
  label,
  bars,
  size = 'md',
  tone = 'accent',
  format = String,
  className,
  ...rest
}: BarChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const small = size === 'sm';
  const top = Math.max(...bars.map((bar) => bar.value));
  const picked = bars.some((bar) => bar.current);
  const place = (index: number) => (index + 0.5) / bars.length;
  const named = spread(bars.length, MANY_BARS);
  // The bars at either end keep their value and label inside the chart.
  const edge = (part: 'value' | 'text', index: number) => {
    const anchor = anchorOf(place(index));
    return anchor !== 'middle' && `kit-bar-chart__${part}--${anchor}`;
  };
  return (
    <div
      {...rest}
      className={cx(
        'kit-bar-chart',
        `kit-bar-chart--${size}`,
        tone !== 'accent' && `kit-bar-chart--${tone}`,
        className,
      )}
    >
      <div
        className="kit-bar-chart__plot"
        aria-hidden="true"
        onPointerMove={
          small
            ? undefined
            : (event) => {
                const box = event.currentTarget.getBoundingClientRect();
                setActive(barAt((event.clientX - box.left) / box.width, bars.length));
              }
        }
        onPointerLeave={small ? undefined : () => setActive(null)}
      >
        {bars.map((bar, index) => (
          <span
            key={bar.label}
            className={cx(
              'kit-bar-chart__item',
              picked && !bar.current && index !== active && 'kit-bar-chart__item--quiet',
            )}
            style={withVars(undefined, { '--_height': `${barHeight(bar.value, top) * 100}%` })}
          >
            <span className="kit-bar-chart__bar" />
            {small || !showsValue(bars, index) ? null : (
              <span className={cx('kit-bar-chart__value', edge('value', index))}>
                {format(bar.value)}
              </span>
            )}
          </span>
        ))}
        {active === null ? null : (
          <span
            className={cx(
              'kit-bar-chart__readout',
              `kit-bar-chart__readout--${anchorOf(place(active))}`,
            )}
            style={withVars(undefined, { '--_x': `${place(active) * 100}%` })}
          >
            <span className="kit-bar-chart__readout-label">{bars[active]?.label}</span>
            {format(bars[active]?.value ?? 0)}
          </span>
        )}
      </div>
      {small ? null : (
        <div className="kit-bar-chart__axis" aria-hidden="true">
          {bars.map((bar, index) => (
            <span
              key={bar.label}
              className={cx(
                'kit-bar-chart__tick',
                index !== named[0] && index !== bars.length - 1 && 'kit-bar-chart__tick--inner',
              )}
            >
              {named.includes(index) ? (
                <span className={cx('kit-bar-chart__text', edge('text', index))}>{bar.label}</span>
              ) : null}
            </span>
          ))}
        </div>
      )}
      <ChartTable
        label={label}
        rows={bars.map((bar) => ({ label: bar.label, value: format(bar.value) }))}
      />
    </div>
  );
}
