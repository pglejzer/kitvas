import { type ComponentPropsWithRef, useId, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { moveThumb } from '../../shared/range/range.ts';
import { withVars } from '../../shared/style/style.ts';

export type RangeSliderProps = Omit<
  ComponentPropsWithRef<'fieldset'>,
  'children' | 'defaultValue' | 'onChange'
> & {
  label: string;
  value?: [number, number] | undefined;
  defaultValue?: [number, number] | undefined;
  min?: number;
  max?: number;
  step?: number;
  /** The text of a shown value and of each thumb's `aria-valuetext`, such as a price. */
  format?: ((value: number) => string) | undefined;
  onChange?: ((value: [number, number]) => void) | undefined;
  /** The accessible word added to the label for the lower thumb. */
  startLabel?: string;
  /** The accessible word added to the label for the upper thumb. */
  endLabel?: string;
};

/** A least and a most on one track: two native range inputs that never pass each other. */
export function RangeSlider({
  label,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  format,
  onChange,
  startLabel = 'Least',
  endLabel = 'Most',
  disabled,
  className,
  style,
  ...rest
}: RangeSliderProps) {
  const labelId = useId();
  const [inner, setInner] = useState<[number, number]>(defaultValue ?? [min, max]);
  const current = value ?? inner;
  const span = max - min;
  const percent = (n: number) => (span > 0 ? ((n - min) / span) * 100 : 0);
  const show = (n: number) => (format ? format(n) : String(n));
  const thumb = (which: 'start' | 'end') => {
    const n = current[which === 'start' ? 0 : 1];
    return (
      <input
        type="range"
        className="kit-range-slider__input"
        aria-label={`${label}, ${which === 'start' ? startLabel : endLabel}`}
        aria-valuetext={format ? show(n) : undefined}
        min={min}
        max={max}
        step={step}
        value={n}
        onChange={(event) => {
          const next = moveThumb(current, which, Number(event.currentTarget.value), step);
          setInner(next);
          onChange?.(next);
        }}
      />
    );
  };
  return (
    <fieldset
      {...rest}
      disabled={disabled}
      aria-labelledby={labelId}
      className={cx(
        'kit-slider',
        'kit-range-slider',
        disabled && 'kit-slider--disabled',
        className,
      )}
      style={withVars(style, {
        '--_from': `${percent(current[0])}%`,
        '--_to': `${percent(current[1])}%`,
      })}
    >
      <div className="kit-slider__head">
        <span id={labelId} className="kit-slider__label">
          {label}
        </span>
        <output className="kit-slider__value">
          {show(current[0])} – {show(current[1])}
        </output>
      </div>
      <div className="kit-range-slider__track">
        {thumb('start')}
        {thumb('end')}
      </div>
    </fieldset>
  );
}
