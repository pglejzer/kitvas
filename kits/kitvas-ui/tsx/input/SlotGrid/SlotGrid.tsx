import type { ComponentPropsWithRef, KeyboardEvent } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { hourLabel, toHours } from '../../shared/time-grid/time-grid.ts';
import { hourOf, marksOf, nextSlot, percentOf, type SlotTone, sidesOf, toneAt } from './slots.ts';

export type SlotGridRow = {
  id: string;
  label: string;
  note?: string | undefined;
  /** How many places it has: one mark each. */
  places: number;
};

export type SlotGridSlot = {
  id: string;
  /** The `id` of its row. */
  row: string;
  /** `HH:MM`, a full hour. */
  at: string;
  /** Places still free. */
  left: number;
  /** Names it for assistive technology, such as "20:00 in Lofoten, 8 places left". */
  name: string;
};

export type SlotGridGround = { from: string; to: string; tone: SlotTone };

export type SlotGridFlag = { at: string; label: string; current?: boolean | undefined };

export type SlotGridProps = Omit<ComponentPropsWithRef<'section'>, 'children' | 'onChange'> & {
  /** Names the region for assistive technology. */
  label: string;
  rows: SlotGridRow[];
  slots: SlotGridSlot[];
  /** The first hour shown. */
  from: number;
  /** The hour where the grid ends. */
  to: number;
  /** The `id` of the picked slot. */
  value?: string | undefined;
  onChange?: ((id: string) => void) | undefined;
  /** How many places are wanted: a slot with fewer left cannot be pressed. */
  need?: number;
  /** The ground behind the hours; where none is given it is light. */
  grounds?: SlotGridGround[];
  /** Words on the ground at a time; the one that is `current` also draws the line of now. */
  flags?: SlotGridFlag[];
};

// Up to this width the grid turns: the hours go down and the rows stand side by side.
const PHONE = '(max-width: 768px)';

/**
 * The free places of a day: a row for each thing that can be booked, the hours across, and in
 * every hour one mark for each place, filled when it is free. Pressing an hour picks it. The grid
 * has one Tab stop; the arrow keys move between the hours that can be pressed, Home and End to the
 * ends of the row. Up to 768 px wide it turns, and the keys follow what is seen.
 */
export function SlotGrid({
  label,
  rows,
  slots,
  from,
  to,
  value,
  onChange,
  need = 1,
  grounds = [],
  flags = [],
  className,
  style,
  ...rest
}: SlotGridProps) {
  const hours = Array.from({ length: Math.max(0, to - from) }, (_, index) => from + index);
  const byCell = new Map(slots.map((slot) => [`${slot.row}|${hourOf(slot.at)}`, slot] as const));
  const rowIds = rows.map((row) => row.id);
  const sides = sidesOf(
    flags.map((flag) => flag.at),
    from,
    to,
  );
  const cols = Math.max(1, ...rows.map((row) => Math.ceil(row.places / 2)));
  // The Tab stop: the picked slot, else the first that can be pressed, in the order of the grid.
  const stops = rows.flatMap((row) =>
    hours.flatMap((hour) => {
      const slot = byCell.get(`${row.id}|${hour}`);
      return slot && slot.left >= need ? [slot] : [];
    }),
  );
  const stop = stops.find((slot) => slot.id === value) ?? stops[0];

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, slot: SlotGridSlot): void => {
    const next = nextSlot(slots, rowIds, slot, event.key, need, window.matchMedia(PHONE).matches);
    if (!next) return;
    event.preventDefault();
    const buttons = event.currentTarget.closest('.kit-slots')?.querySelectorAll('button');
    for (const button of buttons ?? []) {
      if (button.dataset.slot === next.id) button.focus();
    }
  };

  return (
    <section
      {...rest}
      className={cx('kit-slots', className)}
      style={withVars(style, { '--_rows': rows.length, '--_hours': hours.length, '--_cols': cols })}
      aria-label={label}
    >
      <div className="kit-slots__ground" aria-hidden="true">
        {grounds.map((ground) => {
          const start = percentOf(ground.from, from, to);
          return (
            <span
              key={ground.from}
              className={cx('kit-slots__sky', `kit-slots__sky--${ground.tone}`)}
              style={withVars(undefined, {
                '--_at': start,
                '--_len': percentOf(ground.to, from, to) - start,
              })}
            />
          );
        })}
      </div>

      {rows.map((row, index) => (
        <div
          key={row.id}
          className="kit-slots__name"
          style={withVars(undefined, { '--_row': index })}
        >
          <span className="kit-slots__label">{row.label}</span>
          {row.note ? <span className="kit-slots__note">{row.note}</span> : null}
        </div>
      ))}

      {rows.map((row, rowIndex) =>
        hours.map((hour, hourIndex) => {
          const slot = byCell.get(`${row.id}|${hour}`);
          const cell = cx(
            'kit-slots__cell',
            `kit-slots__cell--${toneAt(grounds, hour + 0.5)}`,
            hourIndex === 0 && 'kit-slots__cell--first',
          );
          const place = withVars(undefined, { '--_row': rowIndex, '--_h': hourIndex });
          if (!slot) return <div key={`${row.id}|${hour}`} className={cell} style={place} />;
          const picked = slot.id === value;
          return (
            <div key={slot.id} className={cell} style={place}>
              <button
                type="button"
                data-slot={slot.id}
                className={cx('kit-slots__slot', picked && 'kit-slots__slot--picked')}
                aria-pressed={picked}
                aria-label={slot.name}
                disabled={slot.left < need}
                tabIndex={slot.id === stop?.id ? 0 : -1}
                onClick={() => onChange?.(slot.id)}
                onKeyDown={(event) => onKeyDown(event, slot)}
              >
                <span
                  className="kit-slots__marks"
                  aria-hidden="true"
                  style={withVars(undefined, { '--_row-cols': Math.ceil(row.places / 2) })}
                >
                  {marksOf(row.places, slot.left, picked ? need : 0).map((mark) => (
                    <span
                      key={mark.key}
                      className={cx('kit-slots__mark', `kit-slots__mark--${mark.kind}`)}
                    />
                  ))}
                </span>
              </button>
            </div>
          );
        }),
      )}

      {flags
        .filter((flag) => flag.current)
        .map((flag) => (
          <div
            key={flag.at}
            className="kit-slots__now"
            aria-hidden="true"
            style={withVars(undefined, { '--_pos': percentOf(flag.at, from, to) })}
          />
        ))}

      <div className="kit-slots__flags">
        {flags.map((flag, index) => {
          const before = sides[index] === 'before';
          // A flag that ends at its time stands on the ground just before it (a minute earlier).
          const tone = toneAt(grounds, toHours(flag.at) - (before ? 1 / 60 : 0));
          return (
            <span
              key={`${flag.at} ${flag.label}`}
              className={cx(
                'kit-slots__flag',
                `kit-slots__flag--${tone}`,
                before && 'kit-slots__flag--before',
                flag.current && 'kit-slots__flag--current',
              )}
              style={withVars(undefined, { '--_pos': percentOf(flag.at, from, to) })}
            >
              {flag.label}
            </span>
          );
        })}
      </div>

      {hours.map((hour, index) => (
        <span
          key={hour}
          className="kit-slots__hour"
          aria-hidden="true"
          style={withVars(undefined, { '--_h': index })}
        >
          {hourLabel(hour)}
        </span>
      ))}
    </section>
  );
}
