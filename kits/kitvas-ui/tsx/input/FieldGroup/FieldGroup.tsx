import { type ComponentPropsWithRef, type ReactNode, useId } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type FieldGroupProps = Omit<ComponentPropsWithRef<'fieldset'>, 'children'> & {
  /** The group's name, drawn above the fields. */
  legend: string;
  /** Keeps the legend for assistive technology only. */
  hideLegend?: boolean;
  hint?: string | undefined;
  /** Replaces the hint, is announced and marks the group invalid. */
  error?: string | undefined;
  /** `row` lays the fields side by side and wraps them. */
  direction?: 'column' | 'row';
  children: ReactNode;
};

/** Fields that belong together: a fieldset with a legend, a hint or an error. */
export function FieldGroup({
  legend,
  hideLegend = false,
  hint,
  error,
  direction = 'column',
  id,
  className,
  children,
  ...rest
}: FieldGroupProps) {
  const generatedId = useId();
  const noteId = `${id ?? generatedId}-note`;
  const note = error ?? hint;
  return (
    <fieldset
      {...rest}
      id={id}
      className={cx(
        'kit-field-group',
        direction === 'row' && 'kit-field-group--row',
        error && 'kit-field-group--error',
        className,
      )}
      aria-invalid={error ? true : undefined}
      aria-describedby={note ? noteId : undefined}
    >
      <legend className={cx('kit-field-group__legend', hideLegend && 'kit-visually-hidden')}>
        {legend}
      </legend>
      <div className="kit-field-group__fields">{children}</div>
      {note ? (
        <p id={noteId} className="kit-field-group__note" role={error ? 'alert' : undefined}>
          {note}
        </p>
      ) : null}
    </fieldset>
  );
}
