import type { HTMLAttributes } from 'react';
import { Skeleton } from '../../feedback/Skeleton/Skeleton.tsx';
import { shares } from '../../shared/chart/chart.ts';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';

/** The colours of the first parts, in order; every further part is quiet. */
const COLORS = ['teal', 'copper', 'rose'];

export type SplitBarProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The accessible name of the list. */
  label: string;
  parts: { label: string; value: number; note?: string }[];
  /** How a value is written in the list. */
  format?: (value: number) => string;
  /** `lg` is for a cell of its own on a page: at every width a part is one row, the rows share the height. */
  size?: 'md' | 'lg';
  /** A skeleton stands in the bar and in the place of each value, share and note, and nothing is written, so it keeps its height until the numbers come. */
  loading?: boolean | undefined;
};

export function SplitBar({
  label,
  parts,
  format = String,
  size = 'md',
  loading,
  className,
  ...rest
}: SplitBarProps) {
  const large = size === 'lg';
  const blank = <Skeleton className="kit-split-bar__blank" />;
  const percents = shares(parts.map((part) => part.value));
  const paint = (index: number) => {
    const color = COLORS[index];
    const token = color ? `swatch-${color}` : 'ink-mid';
    return withVars(undefined, { '--_part': `var(--kit-color-${token})` });
  };
  return (
    <div
      {...rest}
      aria-busy={loading || undefined}
      className={cx('kit-split-bar', large && 'kit-split-bar--lg', className)}
    >
      <div className="kit-split-bar__bar" aria-hidden="true">
        {loading ? (
          <Skeleton shape="block" className="kit-split-bar__hold" />
        ) : (
          parts.map((part, index) =>
            part.value > 0 ? (
              <span
                key={part.label}
                className="kit-split-bar__part"
                style={withVars(paint(index), { '--_value': part.value })}
              />
            ) : null,
          )
        )}
      </div>
      <ul className="kit-split-bar__list" aria-label={label}>
        {parts.map((part, index) => {
          const share = `${Math.round(percents[index] ?? 0)}%`;
          return (
            <li key={part.label} className="kit-split-bar__item" style={paint(index)}>
              <span className="kit-split-bar__key" aria-hidden="true" />
              <span className="kit-split-bar__label">{part.label}</span>
              <span className="kit-split-bar__figures">
                <span>{loading ? blank : format(part.value)}</span>
                {large ? null : (
                  <span className="kit-split-bar__share">{loading ? blank : share}</span>
                )}
              </span>
              {large ? (
                <span className="kit-split-bar__sub">
                  {loading ? blank : part.note ? `${share}, ${part.note}` : share}
                </span>
              ) : part.note ? (
                <span className="kit-split-bar__note">{loading ? blank : part.note}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
