import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type SpinnerProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  /** What is on its way; assistive technology reads it. */
  label?: string;
  /** Shows the label beside the ring. */
  showLabel?: boolean;
  /** 16, 24 or 40 px. */
  size?: 'sm' | 'md' | 'lg';
};

export function Spinner({
  label = 'Loading',
  showLabel = false,
  size = 'md',
  className,
  ...rest
}: SpinnerProps) {
  return (
    <span {...rest} role="status" className={cx('kit-spinner', `kit-spinner--${size}`, className)}>
      <svg className="kit-spinner__ring" viewBox="0 0 24 24" aria-hidden="true">
        <circle className="kit-spinner__track" cx="12" cy="12" r="9" pathLength={100} />
        <circle className="kit-spinner__arc" cx="12" cy="12" r="9" pathLength={100} />
      </svg>
      <span className={showLabel ? 'kit-spinner__label' : 'kit-visually-hidden'}>{label}</span>
    </span>
  );
}
