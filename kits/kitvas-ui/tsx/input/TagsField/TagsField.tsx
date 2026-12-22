import {
  type ClipboardEvent,
  type ComponentPropsWithRef,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { useFloating } from '../../shared/dismiss/dismiss.ts';
import { addTags, resolveTag, splitTags } from '../../shared/entry/entry.ts';
import { OptionList } from '../../shared/option-list/OptionList.tsx';
import { type ComboboxOption, matchOptions } from '../../shared/options/options.ts';

export type TagsFieldProps = Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'size'
> & {
  label: string;
  hideLabel?: boolean;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  values?: string[];
  defaultValues?: string[];
  onChange?: (values: string[]) => void;
  /** Suggestions. A value is what the field holds, a label is what the chip and the list show. */
  options?: ComboboxOption[];
  /** Takes only the options; a text that is none of them is not added. */
  onlyOptions?: boolean;
  /** The most values; at it the field stops taking more. */
  max?: number;
  /** The words of the list's row that adds the typed text. */
  addLabel?: (text: string) => string;
  removeLabel?: (label: string) => string;
};

const NONE: string[] = [];

export function TagsField({
  label,
  hideLabel = false,
  hint,
  error,
  size = 'sm',
  values,
  defaultValues = NONE,
  onChange,
  options,
  onlyOptions = false,
  max,
  addLabel = (text) => `Add ${text}`,
  removeLabel = (name) => `Remove ${name}`,
  disabled,
  id,
  className,
  ...rest
}: TagsFieldProps) {
  const [inner, setInner] = useState(defaultValues);
  const held = values ?? inner;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const generated = useId();
  const inputId = id ?? generated;
  const noteId = `${inputId}-note`;
  const note = error ?? hint;
  const full = max !== undefined && held.length >= max;
  const typed = text.trim();
  const has = (value: string) => held.some((have) => have.toLowerCase() === value.toLowerCase());
  const labelOf = (value: string) =>
    options?.find((option) => option.value === value)?.label ?? value;

  const matches = options
    ? matchOptions(
        options.filter((option) => !has(option.value)),
        typed,
      )
    : [];
  const adds =
    options && !onlyOptions && typed && resolveTag(typed, options, true) === null && !has(typed)
      ? [{ value: typed, label: addLabel(typed) }]
      : [];
  const shown = [...matches, ...adds];
  const listed = open && shown.length > 0;
  useFloating(listed, box, list, 'start', true);

  useEffect(() => {
    if (listed) {
      document.getElementById(`${inputId}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [listed, active, inputId]);

  const chips = () => Array.from(box.current?.querySelectorAll<HTMLElement>('[data-chip]') ?? []);

  const commit = (texts: string[]) => {
    const next = addTags(held, texts, { options, onlyOptions, max });
    if (next.length !== held.length) {
      setInner(next);
      onChange?.(next);
    }
    if (texts.some((part) => resolveTag(part, options, onlyOptions) !== null)) {
      setText('');
      setOpen(false);
    }
  };

  const removeAt = (index: number) => {
    const next = held.filter((_, at) => at !== index);
    setInner(next);
    onChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const last = Math.max(0, shown.length - 1);
    const key = event.key;
    if (key === 'Enter') {
      const row = listed ? shown[active] : undefined;
      if (row) {
        event.preventDefault();
        commit([row.value]);
      } else if (typed) {
        event.preventDefault();
        commit([typed]);
      }
    } else if (key === ',') {
      event.preventDefault();
      if (typed) commit([typed]);
    } else if ((key === 'Backspace' || key === 'ArrowLeft') && text === '' && held.length > 0) {
      event.preventDefault();
      chips().at(-1)?.focus();
    } else if (options && (key === 'ArrowDown' || key === 'ArrowUp')) {
      event.preventDefault();
      if (!listed) setOpen(true);
      else if (key === 'ArrowDown') setActive(active >= last ? 0 : active + 1);
      else setActive(active === 0 ? last : active - 1);
    } else if (listed && key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    if (!/[,\n]/u.test(pasted)) return;
    event.preventDefault();
    commit(splitTags(text + pasted));
  };

  const onChipKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const all = chips();
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      all[index - 1]?.focus();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      (all[index + 1] ?? input.current)?.focus();
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      (all[index - 1] ?? input.current)?.focus();
      removeAt(index);
    }
  };

  return (
    <div className={cx('kit-field', 'kit-tags', error && 'kit-field--error', className)}>
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <ul
        ref={box}
        aria-label={label}
        className={cx(
          'kit-tags__box',
          size !== 'sm' && `kit-tags__box--${size}`,
          disabled && 'kit-tags__box--disabled',
        )}
        onClick={(event) => {
          if (event.target === event.currentTarget) input.current?.focus();
        }}
      >
        {held.map((value, index) => (
          <li
            key={value}
            data-chip=""
            tabIndex={-1}
            className="kit-chip kit-tags__chip"
            onKeyDown={(event) => onChipKeyDown(event, index)}
          >
            <span className="kit-chip__text">{labelOf(value)}</span>
            <button
              type="button"
              tabIndex={-1}
              className="kit-chip__remove"
              aria-label={removeLabel(labelOf(value))}
              disabled={disabled}
              onClick={() => {
                input.current?.focus();
                removeAt(index);
              }}
            >
              <Icon name="close" size={12} />
            </button>
          </li>
        ))}
        <li className="kit-tags__entry">
          <input
            {...rest}
            ref={input}
            id={inputId}
            type="text"
            value={text}
            autoComplete="off"
            disabled={disabled}
            readOnly={full}
            className="kit-tags__input"
            {...(options
              ? ({
                  role: 'combobox',
                  'aria-expanded': listed,
                  'aria-controls': listed ? `${inputId}-list` : undefined,
                  'aria-autocomplete': 'list',
                  'aria-activedescendant': listed ? `${inputId}-option-${active}` : undefined,
                } as const)
              : null)}
            aria-invalid={error ? true : undefined}
            aria-describedby={note ? noteId : undefined}
            onChange={(event) => {
              setText(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onBlur={() => setOpen(false)}
          />
        </li>
      </ul>
      {listed ? (
        <OptionList
          listRef={list}
          id={inputId}
          label={label}
          options={shown}
          active={active}
          onActive={setActive}
          isChosen={() => false}
          onPick={(option) => commit([option.value])}
        />
      ) : null}
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
