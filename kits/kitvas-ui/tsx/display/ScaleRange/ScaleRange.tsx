import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';

export type ScaleRangeProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /** What the scale is; the accessible name starts with it. */
  label: string;
  /** The names of the scale in order. */
  steps: string[];
  /** The first place in `steps` the thing covers. */
  from: number;
  /** The last place it covers, itself included. */
  to: number;
  /** Draws the track alone. */
  hideSteps?: boolean;
};

/** The part of a named scale that a thing covers. */
export function ScaleRange({
  label,
  steps,
  from,
  to,
  hideSteps = false,
  className,
  style,
  ...rest
}: ScaleRangeProps) {
  const reach = from === to ? `${steps[from]}` : `${steps[from]} to ${steps[to]}`;
  return (
    <div
      {...rest}
      role="img"
      aria-label={`${label}: ${reach}`}
      className={cx('kit-scale-range', className)}
      style={withVars(style, { '--_steps': steps.length, '--_reach': `${from + 1} / ${to + 2}` })}
    >
      <span className="kit-scale-range__track">
        <span className="kit-scale-range__bar" />
      </span>
      {hideSteps ? null : (
        <>
          <span className="kit-scale-range__steps">
            {steps.map((step, index) => (
              <span
                key={step}
                className={cx(
                  'kit-scale-range__step',
                  index >= from && index <= to && 'kit-scale-range__step--covered',
                )}
              >
                {step}
              </span>
            ))}
          </span>
          <span className="kit-scale-range__reach">{reach}</span>
        </>
      )}
    </div>
  );
}
