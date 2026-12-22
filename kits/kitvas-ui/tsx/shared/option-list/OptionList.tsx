import type { RefObject } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../cx/cx.ts';
import type { ComboboxOption } from '../options/options.ts';

export type OptionListProps = {
  listRef: RefObject<HTMLDivElement | null>;
  /** Prefix of the list's id (`<id>-list`) and of each option's (`<id>-option-<index>`). */
  id: string;
  label: string;
  options: ComboboxOption[];
  active: number;
  onActive: (index: number) => void;
  isChosen: (option: ComboboxOption) => boolean;
  onPick: (option: ComboboxOption) => void;
  /** Shown when no option is left; without it an empty list shows nothing. */
  emptyText?: string | undefined;
};

/** The floating listbox of a field that filters options (`Combobox`, `TagsField`). */
export function OptionList({
  listRef,
  id,
  label,
  options,
  active,
  onActive,
  isChosen,
  onPick,
  emptyText,
}: OptionListProps) {
  return (
    // A press on an option must not take the focus from the field.
    <div
      ref={listRef}
      id={`${id}-list`}
      popover="manual"
      role="listbox"
      aria-label={label}
      className="kit-combobox__list"
      onMouseDown={(event) => event.preventDefault()}
    >
      {options.length === 0 && emptyText ? (
        <p className="kit-combobox__empty">{emptyText}</p>
      ) : null}
      {options.map((option, index) => (
        <div
          key={option.value}
          id={`${id}-option-${index}`}
          role="option"
          tabIndex={-1}
          aria-selected={isChosen(option)}
          className={cx('kit-combobox__option', index === active && 'kit-combobox__option--active')}
          onMouseMove={() => onActive(index)}
          onClick={() => onPick(option)}
        >
          <span className="kit-combobox__text">
            <span className="kit-combobox__label">{option.label}</span>
            {option.detail ? <span className="kit-combobox__detail">{option.detail}</span> : null}
          </span>
          {isChosen(option) ? <Icon name="check" /> : null}
        </div>
      ))}
    </div>
  );
}
