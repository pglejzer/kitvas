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
};

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cx('kit-badge', tone !== 'neutral' && `kit-badge--${tone}`, className)}
    />
  );
}
