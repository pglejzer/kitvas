import type { HTMLAttributes } from 'react';
import { useId } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';

export type RingProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  label: string;
  /** Hides the label to the eye; assistive technology still reads it. */
  hideLabel?: boolean;
  value: number;
  /** The value of a full ring. */
  max?: number;
  /** 40, 72 or 128 px. */
  size?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'good' | 'review' | 'fix';
  /** Shown in the middle and announced in place of the percentage. */
  valueText?: string;
};

export function Ring({
  label,
  hideLabel,
  value,
  max = 100,
  size = 'md',
  tone = 'neutral',
  valueText,
  className,
  style,
  ...rest
}: RingProps) {
  const labelId = useId();
  const share = Math.min(1, Math.max(0, value / max));
  const text = valueText ?? `${Math.round(share * 100)}%`;
  return (
    <div
      {...rest}
      className={cx(
        'kit-ring',
        `kit-ring--${size}`,
        tone !== 'neutral' && `kit-ring--${tone}`,
        share === 0 && 'kit-ring--empty',
        className,
      )}
      style={withVars(style, { '--_value': share * 100 })}
    >
      <meter
        className="kit-visually-hidden"
        aria-labelledby={labelId}
        aria-valuetext={text}
        max={max}
        value={value}
      />
      <span className="kit-ring__figure" aria-hidden="true">
        <svg className="kit-ring__svg" viewBox="0 0 36 36" aria-hidden="true">
          <circle className="kit-ring__track" cx="18" cy="18" r="15" />
          <circle className="kit-ring__arc" cx="18" cy="18" r="15" pathLength={100} />
        </svg>
        <span className="kit-ring__value">{text}</span>
      </span>
      <span id={labelId} className={cx('kit-ring__label', hideLabel && 'kit-visually-hidden')}>
        {label}
      </span>
    </div>
  );
}
