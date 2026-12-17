import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../core/cx.ts';
import { Icon } from './Icon.tsx';

export type StatProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  label: string;
  value: string;
  /** The unit, small beside the figure, such as "mmHg". */
  unit?: string;
  /** How the figure moved, such as "+12% on last month". */
  change?: string;
  /** An arrow beside `change`. */
  trend?: 'up' | 'down';
  /** Colours the arrow, never the text. */
  tone?: 'neutral' | 'good' | 'review' | 'fix';
  note?: string;
  /** Shown under the figure, such as a Meter. */
  children?: ReactNode;
};

export function Stat({
  label,
  value,
  unit,
  change,
  trend,
  tone = 'neutral',
  note,
  children,
  className,
  ...rest
}: StatProps) {
  return (
    <div {...rest} className={cx('kit-stat', tone !== 'neutral' && `kit-stat--${tone}`, className)}>
      <span className="kit-stat__label">{label}</span>
      <span className="kit-stat__value">
        {value}
        {unit ? <span className="kit-stat__unit"> {unit}</span> : null}
      </span>
      {change ? (
        <span className="kit-stat__change">
          {trend ? (
            <Icon
              name={trend === 'up' ? 'arrow-up' : 'arrow-down'}
              size={12}
              className="kit-stat__trend"
            />
          ) : null}
          {change}
        </span>
      ) : null}
      {note ? <span className="kit-stat__note">{note}</span> : null}
      {children}
    </div>
  );
}
