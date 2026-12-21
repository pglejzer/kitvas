import type { HTMLAttributes } from 'react';
import { cx } from '../../core/cx.ts';
import { withVars } from '../../core/style.ts';
import { shares } from './chart.ts';

/** The colours of the first parts, in order; every further part is quiet. */
const COLORS = ['teal', 'copper', 'rose'];

export type SplitBarProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** The accessible name of the list. */
  label: string;
  parts: { label: string; value: number; note?: string }[];
  /** How a value is written in the list. */
  format?: (value: number) => string;
};

export function SplitBar({ label, parts, format = String, className, ...rest }: SplitBarProps) {
  const percents = shares(parts.map((part) => part.value));
  const paint = (index: number) => {
    const color = COLORS[index];
    const token = color ? `swatch-${color}` : 'ink-mid';
    return withVars(undefined, { '--_part': `var(--kit-color-${token})` });
  };
  return (
    <div {...rest} className={cx('kit-split-bar', className)}>
      <div className="kit-split-bar__bar" aria-hidden="true">
        {parts.map((part, index) =>
          part.value > 0 ? (
            <span
              key={part.label}
              className="kit-split-bar__part"
              style={withVars(paint(index), { '--_value': part.value })}
            />
          ) : null,
        )}
      </div>
      <ul className="kit-split-bar__list" aria-label={label}>
        {parts.map((part, index) => (
          <li key={part.label} className="kit-split-bar__item" style={paint(index)}>
            <span className="kit-split-bar__key" aria-hidden="true" />
            <span className="kit-split-bar__label">{part.label}</span>
            <span className="kit-split-bar__figures">
              <span>{format(part.value)}</span>
              <span className="kit-split-bar__share">{Math.round(percents[index] ?? 0)}%</span>
            </span>
            {part.note ? <span className="kit-split-bar__note">{part.note}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
