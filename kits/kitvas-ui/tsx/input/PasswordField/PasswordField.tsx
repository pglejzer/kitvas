import { type ComponentPropsWithRef, type KeyboardEvent, useId, useState } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';

export type PasswordRule = { label: string; test: (value: string) => boolean };

export type PasswordFieldProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'size'> & {
  label: string;
  hideLabel?: boolean;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** A list under the field that ticks each rule as the password meets it. */
  rules?: PasswordRule[];
  /** The name of the button that shows the password. */
  showLabel?: string;
  /** Said while Caps Lock is on. */
  capsLabel?: string;
  metLabel?: string;
  unmetLabel?: string;
};

export function PasswordField({
  label,
  hideLabel = false,
  hint,
  error,
  size = 'sm',
  rules,
  showLabel = 'Show password',
  capsLabel = 'Caps Lock is on',
  metLabel = 'Met',
  unmetLabel = 'Not met',
  autoComplete,
  onChange,
  onKeyDown,
  onKeyUp,
  onBlur,
  id,
  className,
  disabled,
  ...rest
}: PasswordFieldProps) {
  const [typed, setTyped] = useState(String(rest.defaultValue ?? ''));
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const rulesId = `${inputId}-rules`;
  const note = error ?? hint;
  const current = String(rest.value ?? typed);
  const describedBy = [note ? noteId : '', rules ? rulesId : ''].filter(Boolean).join(' ');

  const watchCaps = (event: KeyboardEvent<HTMLInputElement>) =>
    setCaps(event.getModifierState('CapsLock'));

  return (
    <div className={cx('kit-field', 'kit-password', error && 'kit-field--error', className)}>
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <div className="kit-field__search">
        <input
          {...rest}
          id={inputId}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete ?? (rules ? 'new-password' : 'current-password')}
          disabled={disabled}
          className={cx(
            'kit-field__control',
            'kit-password__control',
            size !== 'sm' && `kit-field__control--${size}`,
          )}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => {
            setTyped(event.target.value);
            onChange?.(event);
          }}
          onKeyDown={(event) => {
            watchCaps(event);
            onKeyDown?.(event);
          }}
          onKeyUp={(event) => {
            watchCaps(event);
            onKeyUp?.(event);
          }}
          onBlur={(event) => {
            setCaps(false);
            onBlur?.(event);
          }}
        />
        <button
          type="button"
          className="kit-password__toggle"
          aria-label={showLabel}
          aria-pressed={shown}
          disabled={disabled}
          onClick={() => setShown(!shown)}
        >
          <Icon name={shown ? 'eye-off' : 'eye'} />
        </button>
      </div>
      <div role="status" className="kit-password__caps">
        {caps ? (
          <>
            <Icon name="alert" />
            {capsLabel}
          </>
        ) : null}
      </div>
      {rules ? (
        <ul id={rulesId} className="kit-password__rules">
          {rules.map((rule) => {
            const met = rule.test(current);
            return (
              <li
                key={rule.label}
                className={cx('kit-password__rule', met && 'kit-password__rule--met')}
              >
                <Icon name={met ? 'check' : 'minus'} />
                <span>{rule.label}</span>
                <span className="kit-visually-hidden">{met ? metLabel : unmetLabel}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
