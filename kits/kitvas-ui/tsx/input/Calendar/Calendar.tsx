import { type ComponentPropsWithRef, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { dateName, monthGrid, monthName, monthOf, moveDate, shiftMonth } from './calendar.ts';

export type CalendarProps = Omit<ComponentPropsWithRef<'div'>, 'onChange' | 'defaultValue'> & {
  /** Names the table of days for assistive technology, such as "Choose a day". */
  label: string;
  /** The month shown first, `YYYY-MM`. */
  month: string;
  /** The chosen day, `YYYY-MM-DD`. */
  value?: string | undefined;
  defaultValue?: string | undefined;
  onChange?: ((date: string) => void) | undefined;
  /** Today, `YYYY-MM-DD`: the day with the mark. */
  today?: string | undefined;
  /** Days that hold something, `YYYY-MM-DD`: each gets a dot. */
  marked?: string[] | undefined;
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * A month to choose a day from, as a table of day buttons: one day takes the Tab stop, the arrow keys move
 * by a day or a week, Home and End to the week's ends, Page Up and Page Down by a month. It always
 * shows six weeks, so its height does not change.
 */
export function Calendar({
  label,
  month,
  value,
  defaultValue,
  onChange,
  today,
  marked = [],
  className,
  ...rest
}: CalendarProps) {
  const [shown, setShown] = useState(month);
  const [own, setOwn] = useState(defaultValue);
  const [focused, setFocused] = useState<string>();
  const grid = useRef<HTMLTableElement>(null);
  const moving = useRef(false);
  const chosen = value ?? own;
  const weeks = monthGrid(shown);
  const days = weeks.flat();
  const wanted = focused ?? chosen ?? today;
  const tab = wanted && days.includes(wanted) ? wanted : `${shown}-01`;

  // A key moved the focus to a day that may be on another page of the month: focus it once drawn.
  useEffect(() => {
    if (!moving.current || !focused) return;
    moving.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-date="${focused}"]`)?.focus();
  }, [focused]);

  const choose = (date: string): void => {
    if (value === undefined) setOwn(date);
    setFocused(date);
    setShown(monthOf(date));
    onChange?.(date);
  };
  const onKeyDown = (event: KeyboardEvent, date: string): void => {
    const next = moveDate(date, event.key);
    if (!next) return;
    event.preventDefault();
    moving.current = true;
    setFocused(next);
    setShown(monthOf(next));
  };

  return (
    <div {...rest} className={cx('kit-calendar', className)}>
      <div className="kit-calendar__head">
        <span className="kit-calendar__title" aria-live="polite">
          {monthName(shown)}
        </span>
        <div className="kit-calendar__nav">
          <IconButton
            icon="chevron-left"
            label="Previous month"
            onClick={() => setShown(shiftMonth(shown, -1))}
          />
          <IconButton
            icon="chevron-right"
            label="Next month"
            onClick={() => setShown(shiftMonth(shown, 1))}
          />
        </div>
      </div>
      <table ref={grid} aria-label={label} className="kit-calendar__grid">
        <thead>
          <tr>
            {WEEKDAYS.map((name) => (
              <th key={name} scope="col" abbr={name} className="kit-calendar__weekday">
                {name.slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const isMarked = marked.includes(date);
                return (
                  <td key={date} className="kit-calendar__cell">
                    <button
                      type="button"
                      data-date={date}
                      aria-pressed={chosen === date}
                      tabIndex={date === tab ? 0 : -1}
                      aria-label={isMarked ? `${dateName(date)}, has items` : dateName(date)}
                      aria-current={date === today ? 'date' : undefined}
                      className={cx(
                        'kit-calendar__day',
                        monthOf(date) !== shown && 'kit-calendar__day--outside',
                        date === chosen && 'kit-calendar__day--chosen',
                        date === today && 'kit-calendar__day--today',
                        isMarked && 'kit-calendar__day--marked',
                      )}
                      onClick={() => choose(date)}
                      onKeyDown={(event) => onKeyDown(event, date)}
                    >
                      {Number(date.slice(8))}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
