import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  /** `quiet` has a line and no fill; `copper`, `coral`, `rose` and `teal` label what is not a state. */
  tone?:
    | 'neutral'
    | 'quiet'
    | 'accent'
    | 'fix'
    | 'review'
    | 'good'
    | 'copper'
    | 'coral'
    | 'rose'
    | 'teal';
  /** Filled, to be told apart at a glance: a state or the accent in its colour, any other in ink. */
  solid?: boolean;
};

export function Badge({ tone = 'neutral', solid, className, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cx(
        'kit-badge',
        tone !== 'neutral' && `kit-badge--${tone}`,
        solid && 'kit-badge--solid',
        className,
      )}
    />
  );
}
