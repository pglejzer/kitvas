import { type ComponentPropsWithRef, useId } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';

export type SearchProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'size'> & {
  /** The accessible name. Hidden to the eye unless `hideLabel` is false. */
  label: string;
  /** `false` draws the label above the field. */
  hideLabel?: boolean;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
};

export function Search({
  label,
  hideLabel = true,
  size = 'sm',
  id,
  className,
  ...rest
}: SearchProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className={cx('kit-field', className)}>
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <div className="kit-field__search">
        <Icon name="search" className="kit-field__search-icon" />
        <input
          {...rest}
          id={inputId}
          type="search"
          className={cx(
            'kit-field__control',
            'kit-field__control--search',
            size !== 'sm' && `kit-field__control--${size}`,
          )}
        />
      </div>
    </div>
  );
}
