import { type ComponentPropsWithRef, useId, useLayoutEffect, useRef } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';

export type SegmentedOption = { value: string; label: string; icon?: IconName | undefined };

export type SegmentedControlProps = Omit<
  ComponentPropsWithRef<'fieldset'>,
  'onChange' | 'defaultValue' | 'value' | 'children'
> & {
  /** The group's name for assistive technology; drawn above the track when `hideLabel` is false. */
  label: string;
  /** `false` draws the label above the track. */
  hideLabel?: boolean;
  options: SegmentedOption[];
  value?: string | undefined;
  defaultValue?: string | undefined;
  onChange?: ((value: string) => void) | undefined;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
};

/**
 * One of several, as a fieldset of native radio inputs: one tab stop, the arrow keys move the
 * choice, and a form reads it. The legend is hidden to the eye; with `hideLabel` false the same
 * text is drawn above the track as a field label.
 */
export function SegmentedControl({
  label,
  hideLabel = true,
  options,
  value,
  defaultValue,
  onChange,
  size = 'sm',
  className,
  ...rest
}: SegmentedControlProps) {
  const name = useId();
  const chosen = useRef<HTMLLabelElement>(null);
  const shown = value ?? defaultValue;
  // A track wider than its room scrolls: the chosen segment is brought into it.
  useLayoutEffect(() => {
    const item = chosen.current;
    const box = item?.parentElement;
    if (!item || !box || shown === undefined) return;
    box.scrollLeft = item.offsetLeft - (box.clientWidth - item.offsetWidth) / 2;
  }, [shown]);
  const track = (
    <fieldset
      {...rest}
      className={cx('kit-segmented', size !== 'sm' && `kit-segmented--${size}`, className)}
    >
      <legend className="kit-visually-hidden">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="kit-segmented__item"
          ref={option.value === shown ? chosen : undefined}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            className="kit-segmented__input"
            checked={value === undefined ? undefined : value === option.value}
            defaultChecked={value === undefined ? defaultValue === option.value : undefined}
            onChange={() => onChange?.(option.value)}
          />
          <span className="kit-segmented__face">
            {option.icon ? <Icon name={option.icon} /> : null}
            {option.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
  return hideLabel ? (
    track
  ) : (
    <div className="kit-field">
      <span className="kit-field__label" aria-hidden="true">
        {label}
      </span>
      {track}
    </div>
  );
}
