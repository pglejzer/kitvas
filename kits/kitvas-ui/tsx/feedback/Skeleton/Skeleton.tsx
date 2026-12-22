import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type SkeletonProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  /** `block` fills its container's width; give it a height with a class or a style. */
  shape?: 'text' | 'block' | 'circle';
  /** Text only: how many lines; the last of several is shorter. */
  lines?: number;
};

export function Skeleton({ shape = 'text', lines = 1, className, ...rest }: SkeletonProps) {
  return (
    <span
      {...rest}
      className={cx('kit-skeleton', `kit-skeleton--${shape}`, className)}
      aria-hidden="true"
    >
      {shape === 'text'
        ? Array.from({ length: lines }, (_, index) => `line-${index}`).map((line) => (
            <span key={line} className="kit-skeleton__line" />
          ))
        : null}
    </span>
  );
}
