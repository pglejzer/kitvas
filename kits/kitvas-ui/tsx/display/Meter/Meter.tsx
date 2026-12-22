import type { HTMLAttributes } from 'react';
import { useId } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';

export type MeterProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  label: string;
  /** Hides the label to the eye; assistive technology still reads it. */
  hideLabel?: boolean;
  value: number;
  /** The value of a full track. */
  max?: number;
  /** Shown and announced in place of the percentage. */
  valueText?: string;
  hideValue?: boolean;
  tone?: 'neutral' | 'good' | 'review' | 'fix';
};

export function Meter({
  label,
  hideLabel,
  value,
  max = 100,
  valueText,
  hideValue,
  tone = 'neutral',
  className,
  ...rest
}: MeterProps) {
  const labelId = useId();
  const share = Math.min(1, Math.max(0, value / max));
  const text = valueText ?? `${Math.round(share * 100)}%`;
  return (
    <div
      {...rest}
      className={cx('kit-meter', tone !== 'neutral' && `kit-meter--${tone}`, className)}
    >
      <span id={labelId} className={cx('kit-meter__label', hideLabel && 'kit-visually-hidden')}>
        {label}
      </span>
      <meter
        className="kit-visually-hidden"
        aria-labelledby={labelId}
        aria-valuetext={text}
        max={max}
        value={value}
      />
      <span className="kit-meter__track" aria-hidden="true">
        <span
          className="kit-meter__bar"
          style={withVars(undefined, { '--_value': `${share * 100}%` })}
        />
      </span>
      {hideValue ? null : (
        <span className="kit-meter__value" aria-hidden="true">
          {text}
        </span>
      )}
    </div>
  );
}
