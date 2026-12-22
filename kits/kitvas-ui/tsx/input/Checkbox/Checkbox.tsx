import { type ComponentPropsWithRef, type ReactNode, useId } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'children'> & {
  label: ReactNode;
  /** A note under the box; marks it invalid. */
  error?: string | undefined;
};

/** A native checkbox, restyled in place so focus, the keyboard and forms keep working. */
export function Checkbox({ label, error, id, className, ...rest }: CheckboxProps) {
  const generatedId = useId();
  const noteId = `${id ?? generatedId}-note`;
  const box = (
    <label className={cx('kit-checkbox', !error && className)}>
      <input
        {...rest}
        id={id}
        type="checkbox"
        className="kit-checkbox__box"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? noteId : undefined}
      />
      <span className="kit-checkbox__label">{label}</span>
    </label>
  );
  return error ? (
    <div className={cx('kit-checkbox-field', className)}>
      {box}
      <p id={noteId} className="kit-checkbox-field__note">
        {error}
      </p>
    </div>
  ) : (
    box
  );
}
