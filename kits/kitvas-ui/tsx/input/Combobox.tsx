import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { cx } from '../core/cx.ts';
import { Icon } from '../display/Icon.tsx';
import type { IconName } from '../display/icon-paths.ts';
import { useFloating } from '../overlay/dismiss.ts';
import { type ComboboxOption, matchOptions } from './options.ts';

export type ComboboxProps = {
  label: string;
  hideLabel?: boolean;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  placeholder?: string;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** Drawn before the text, such as `search`. */
  icon?: IconName;
  options: ComboboxOption[];
  /** The `value` of the chosen option. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Shown in the list when no option matches. */
  emptyText?: string;
  disabled?: boolean;
  className?: string;
};

export function Combobox({
  label,
  hideLabel = false,
  hint,
  error,
  placeholder,
  size = 'sm',
  icon,
  options,
  value,
  defaultValue = '',
  onChange,
  emptyText = 'No matches',
  disabled,
  className,
}: ComboboxProps) {
  const [inner, setInner] = useState(defaultValue);
  const chosen = value ?? inner;
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const inputId = `${id}-input`;
  const listId = `${id}-list`;
  const noteId = `${id}-note`;
  const note = error ?? hint;
  const selected = options.find((option) => option.value === chosen);
  const shown = query === null ? options : matchOptions(options, query);
  const activeId = `${id}-option-${active}`;
  useFloating(open, input, list, 'start', true);

  useEffect(() => {
    if (open) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeId]);

  const show = () => {
    setActive(
      Math.max(
        0,
        shown.findIndex((option) => option.value === chosen),
      ),
    );
    setOpen(true);
  };

  const choose = (option: ComboboxOption) => {
    setInner(option.value);
    setQuery(null);
    setOpen(false);
    onChange?.(option.value);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = Math.max(0, shown.length - 1);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (open) setActive(active >= last ? 0 : active + 1);
      else show();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (open) setActive(active === 0 ? last : active - 1);
      else show();
    } else if (open && event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (open && event.key === 'End') {
      event.preventDefault();
      setActive(last);
    } else if (open && event.key === 'Enter') {
      event.preventDefault();
      const option = shown[active];
      if (option) choose(option);
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      setQuery(null);
      setOpen(false);
    }
  };

  return (
    <div className={cx('kit-field', 'kit-combobox', error && 'kit-field--error', className)}>
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <div className="kit-field__search">
        {icon ? <Icon name={icon} className="kit-field__search-icon" /> : null}
        <input
          ref={input}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? activeId : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          placeholder={placeholder}
          disabled={disabled}
          value={query ?? selected?.label ?? ''}
          className={cx(
            'kit-field__control',
            icon && 'kit-field__control--search',
            size !== 'sm' && `kit-field__control--${size}`,
          )}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onClick={(event) => {
            event.currentTarget.select();
            show();
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            setQuery(null);
            setOpen(false);
          }}
        />
        {open ? (
          // A press on an option must not take the focus from the field.
          <div
            ref={list}
            id={listId}
            popover="manual"
            role="listbox"
            aria-label={label}
            className="kit-combobox__list"
            onMouseDown={(event) => event.preventDefault()}
          >
            {shown.length === 0 ? <p className="kit-combobox__empty">{emptyText}</p> : null}
            {shown.map((option, index) => (
              <div
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                tabIndex={-1}
                aria-selected={option.value === chosen}
                className={cx(
                  'kit-combobox__option',
                  index === active && 'kit-combobox__option--active',
                )}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(option)}
              >
                <span className="kit-combobox__text">
                  <span className="kit-combobox__label">{option.label}</span>
                  {option.detail ? (
                    <span className="kit-combobox__detail">{option.detail}</span>
                  ) : null}
                </span>
                {option.value === chosen ? <Icon name="check" /> : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
