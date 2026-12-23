import {
  type ComponentPropsWithRef,
  type KeyboardEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';
import {
  formatTime,
  fromMinutes,
  inRange,
  minuteSteps,
  parseTime,
  partAt,
  stepTime,
  toMinutes,
} from '../../shared/pick/pick.ts';

export type TimeFieldProps = Omit<
  ComponentPropsWithRef<'input'>,
  'size' | 'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step'
> & {
  label: string;
  hint?: string | undefined;
  /** Replaces the hint and marks the field invalid. */
  error?: string | undefined;
  hideLabel?: boolean;
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px on a phone. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** The time as `HH:MM` on a 24 hour clock, whatever the clock shown. */
  value?: string | undefined;
  defaultValue?: string | undefined;
  onChange?: ((value: string) => void) | undefined;
  /** Minutes between the times of the panel and of an arrow on the minute. */
  step?: number;
  /** The earliest time, as `HH:MM`. */
  min?: string | undefined;
  /** The latest time, as `HH:MM`. */
  max?: string | undefined;
  /** 12 adds AM and PM to what is shown and typed. */
  clock?: 24 | 12;
  openLabel?: string;
  hoursLabel?: string;
  minutesLabel?: string;
  periodLabel?: string;
};

type Item = { key: string; text: string; selected: boolean; disabled: boolean; pick: () => void };

/** A column of the panel: a listbox the arrow keys walk, where only the chosen one is in the tab order. */
function Column({ label, items }: { label: string; items: Item[] }) {
  const tabbed =
    items.find((item) => item.selected && !item.disabled) ?? items.find((item) => !item.disabled);
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const buttons = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
    ];
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    buttons[at + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
  };
  return (
    <div role="listbox" aria-label={label} className="kit-time__column" onKeyDown={walk}>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="option"
          aria-selected={item.selected}
          disabled={item.disabled}
          tabIndex={item === tabbed ? 0 : -1}
          className="kit-time__option"
          onClick={item.pick}
        >
          {item.text}
        </button>
      ))}
    </div>
  );
}

/** A text field for a time with a panel of hours and minutes: never the browser's own time input. */
export function TimeField({
  label,
  hint,
  error,
  hideLabel = false,
  size = 'sm',
  value,
  defaultValue,
  onChange,
  step = 15,
  min,
  max,
  clock = 24,
  openLabel = 'Choose a time',
  hoursLabel = 'Hours',
  minutesLabel = 'Minutes',
  periodLabel = 'AM or PM',
  id,
  className,
  disabled,
  ...rest
}: TimeFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const noteId = `${inputId}-note`;
  const panelId = `${inputId}-panel`;
  const note = error ?? hint;
  const [inner, setInner] = useState(defaultValue);
  const current = (value ?? inner) || undefined;
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const caret = useRef<{ part: 'hour' | 'minute'; input: HTMLInputElement } | null>(null);
  useFloating(open, box, panel, 'start');
  useDismiss(open, root, (reason) => {
    setOpen(false);
    if (reason === 'escape') button.current?.focus();
  });

  useLayoutEffect(() => {
    const pending = caret.current;
    if (!pending) return;
    caret.current = null;
    const colon = pending.input.value.indexOf(':');
    const at = pending.part === 'hour' ? Math.max(colon, 0) : colon + 3;
    pending.input.setSelectionRange(at, at);
  });

  // Each column opens with its chosen row in the middle, as far as its list reaches.
  useEffect(() => {
    if (!open) return;
    const chosen = [
      ...(panel.current?.querySelectorAll<HTMLElement>('[aria-selected="true"]') ?? []),
    ];
    for (const row of chosen) {
      const column = row.parentElement as HTMLElement;
      column.scrollTop = row.offsetTop - (column.clientHeight - row.offsetHeight) / 2;
    }
    chosen[0]?.focus();
  }, [open]);

  const text = draft ?? (current ? formatTime(current, clock) : '');
  const commit = (next: string) => {
    setInner(next);
    onChange?.(next);
  };
  const settle = () => {
    const parsed = draft === null ? null : parseTime(draft);
    if (parsed !== null && inRange(toMinutes(parsed), min, max)) commit(parsed);
    setDraft(null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      settle();
      return;
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const input = event.currentTarget;
    const part = partAt(input.value, input.selectionStart ?? 0);
    const base = parseTime(input.value) ?? current ?? min ?? '00:00';
    caret.current = { part, input };
    setDraft(null);
    commit(stepTime(base, part, event.key === 'ArrowUp' ? 1 : -1, step, min, max));
  };

  const base = current ?? min ?? '00:00';
  const baseMinutes = toMinutes(base);
  const baseHour = Math.floor(baseMinutes / 60);
  const minutes = minuteSteps(step);
  const pm = baseHour >= 12;
  const hourItems: Item[] = Array.from({ length: clock === 12 ? 12 : 24 }, (_, index) => {
    const hour = clock === 12 ? ((index + 1) % 12) + (pm ? 12 : 0) : index;
    const shown = clock === 12 ? index + 1 : hour;
    const first = minutes.find((minute) => inRange(hour * 60 + minute, min, max));
    const keep = hour * 60 + (baseMinutes % 60);
    return {
      key: `h${hour}`,
      text: clock === 12 ? String(shown) : String(shown).padStart(2, '0'),
      selected: current !== undefined && hour === baseHour,
      disabled: first === undefined,
      pick: () => {
        const next = inRange(keep, min, max) ? keep : hour * 60 + (first ?? 0);
        commit(fromMinutes(next));
      },
    };
  });
  const minuteItems: Item[] = minutes.map((minute) => ({
    key: `m${minute}`,
    text: String(minute).padStart(2, '0'),
    selected: current !== undefined && minute === baseMinutes % 60,
    disabled: !inRange(baseHour * 60 + minute, min, max),
    pick: () => {
      commit(fromMinutes(baseHour * 60 + minute));
      setOpen(false);
      button.current?.focus();
    },
  }));
  const periodItems: Item[] = [false, true].map((isPm) => {
    const moved = (baseMinutes + (isPm === pm ? 0 : isPm ? 720 : -720) + 1440) % 1440;
    return {
      key: isPm ? 'pm' : 'am',
      text: isPm ? 'PM' : 'AM',
      selected: current !== undefined && isPm === pm,
      disabled: !inRange(moved, min, max),
      pick: () => commit(fromMinutes(moved)),
    };
  });

  return (
    <div ref={root} className={cx('kit-field', 'kit-time', error && 'kit-field--error', className)}>
      <label
        className={cx('kit-field__label', hideLabel && 'kit-visually-hidden')}
        htmlFor={inputId}
      >
        {label}
      </label>
      <div ref={box} className={cx('kit-pick-box', size !== 'sm' && `kit-pick-box--${size}`)}>
        <input
          {...rest}
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className={cx('kit-field__control', size !== 'sm' && `kit-field__control--${size}`)}
          value={text}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onBlur={settle}
          onKeyDown={onKeyDown}
        />
        <button
          ref={button}
          type="button"
          className="kit-pick-box__button"
          aria-label={openLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          disabled={disabled}
          onClick={() => setOpen(!open)}
        >
          <Icon name="clock" />
        </button>
      </div>
      {open ? (
        <div
          ref={panel}
          id={panelId}
          popover="manual"
          role="dialog"
          aria-label={openLabel}
          className="kit-time__panel"
        >
          <Column label={hoursLabel} items={hourItems} />
          <Column label={minutesLabel} items={minuteItems} />
          {clock === 12 ? <Column label={periodLabel} items={periodItems} /> : null}
        </div>
      ) : null}
      {note ? (
        <p id={noteId} className="kit-field__note">
          {note}
        </p>
      ) : null}
    </div>
  );
}
