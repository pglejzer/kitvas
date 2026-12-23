import type { HTMLAttributes, ReactNode } from 'react';
import { Skeleton } from '../../feedback/Skeleton/Skeleton.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';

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
  /** A skeleton stands in the place of the figure, and of the change and the note when there are some, so the row keeps its height; the unit is not shown. */
  loading?: boolean | undefined;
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
  loading,
  className,
  ...rest
}: StatProps) {
  return (
    <div {...rest} className={cx('kit-stat', tone !== 'neutral' && `kit-stat--${tone}`, className)}>
      <span className="kit-stat__label">{label}</span>
      <span className="kit-stat__value">
        {loading ? (
          <Skeleton className="kit-stat__hold" />
        ) : (
          <>
            {value}
            {unit ? <span className="kit-stat__unit"> {unit}</span> : null}
          </>
        )}
      </span>
      {change ? (
        <span className="kit-stat__change">
          {loading ? (
            <Skeleton className="kit-stat__hold" />
          ) : (
            <>
              {trend ? (
                <Icon
                  name={trend === 'up' ? 'arrow-up' : 'arrow-down'}
                  size={12}
                  className="kit-stat__trend"
                />
              ) : null}
              {change}
            </>
          )}
        </span>
      ) : null}
      {note ? (
        <span className="kit-stat__note">
          {loading ? <Skeleton className="kit-stat__hold" /> : note}
        </span>
      ) : null}
      {children}
    </div>
  );
}
