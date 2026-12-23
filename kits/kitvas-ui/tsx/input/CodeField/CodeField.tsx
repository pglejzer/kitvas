import { type ChangeEvent, type ComponentPropsWithRef, useId, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { cleanCode } from '../../shared/entry/entry.ts';
import { withVars } from '../../shared/style/style.ts';

export type CodeFieldProps = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'size' | 'maxLength'
> & {
  label: string;
  hideLabel?: boolean;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** The signs of the code, 4 to 8. */
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  /** Called once the last sign is in. */
  onComplete?: (code: string) => void;
  kind?: 'digits' | 'letters';
};

export function CodeField({
  label,
  hideLabel = false,
  hint,
  error,
  size = 'sm',
  length = 6,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  kind = 'digits',
  id,
  className,
  style,
  ...rest
}: CodeFieldProps) {
  const [inner, setInner] = useState(defaultValue);
  const code = value ?? inner;
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const note = error ?? hint;
  const cells = Math.min(8, Math.max(4, length));
  const from = Math.min(range[0], code.length);
  const to = Math.min(range[1], code.length);
  const places = Array.from({ length: cells }, (_, place) => place);
  const current = Math.min(from, cells - 1);

  const track = (input: HTMLInputElement) =>
    setRange([input.selectionStart ?? 0, input.selectionEnd ?? 0]);

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const next = cleanCode(event.target.value, kind, cells);
    track(event.target);
    setInner(next);
    if (next === code) return;
    onChange?.(next);
    if (next.length === cells) onComplete?.(next);
  };

  return (
    <div
      className={cx('kit-field', 'kit-code', error && 'kit-field--error', className)}
      style={withVars(style, { '--_cells': cells })}
    >
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <div className={cx('kit-code__box', size !== 'sm' && `kit-code__box--${size}`)}>
        <input
          {...rest}
          id={inputId}
          type="text"
          value={code}
          inputMode={kind === 'digits' ? 'numeric' : 'text'}
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          className="kit-code__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          onChange={change}
          onSelect={(event) => track(event.currentTarget)}
          onKeyUp={(event) => track(event.currentTarget)}
          onPointerUp={(event) => track(event.currentTarget)}
          onFocus={(event) => track(event.currentTarget)}
        />
        {places.map((place) => (
          <span
            key={place}
            aria-hidden="true"
            className={cx(
              'kit-code__cell',
              from === to && place === current && 'kit-code__cell--active',
              place >= from && place < to && 'kit-code__cell--selected',
            )}
          >
            {code[place]}
            {from === to && place === current && !code[place] ? (
              <span className="kit-code__caret" />
            ) : null}
          </span>
        ))}
      </div>
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
