import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { hourLabel, placeSlots, toHours } from '../../shared/time-grid/time-grid.ts';

export type TimeGridDay = { id: string; label: string; current?: boolean | undefined };

export type TimeGridItem = {
  id: string;
  /** The `id` of the day it falls on. */
  day: string;
  /** `HH:MM`. */
  start: string;
  /** `HH:MM`. */
  end: string;
  content: ReactNode;
  /** The item under way now: an accent border and `aria-current="time"`. */
  current?: boolean | undefined;
  /** Draws no ground and no padding, for content that draws its own box, such as a `Popover` with `fill`. */
  bare?: boolean | undefined;
};

export type TimeGridProps = Omit<ComponentPropsWithRef<'section'>, 'children'> & {
  /** Names the region for assistive technology. */
  label: string;
  days: TimeGridDay[];
  items: TimeGridItem[];
  /** The first hour shown. */
  from?: number;
  /** The hour where the grid ends. */
  to?: number;
  /** A line across that day's column at that time. */
  now?: { day: string; time: string } | undefined;
  /** One hour is 64 px (`md`) or 80 px (`lg`) tall; `lg` gives blocks in narrow day columns room for their titles. */
  size?: 'md' | 'lg';
};

/**
 * A grid of days over hours: each item stands where its times put it, and items that overlap share
 * the column side by side. Each day is a list in time order. When the days do not fit, the grid
 * scrolls sideways in its own box, which is a named region a keyboard can reach.
 */
export function TimeGrid({
  label,
  days,
  items,
  from = 8,
  to = 18,
  now,
  size = 'md',
  className,
  style,
  ...rest
}: TimeGridProps) {
  const hours = Array.from({ length: Math.max(0, to - from) }, (_, index) => from + index);
  return (
    <section
      {...rest}
      className={cx('kit-time-grid', size === 'lg' && 'kit-time-grid--lg', className)}
      style={withVars(style, { '--_days': days.length, '--_hours': hours.length })}
      aria-label={label}
      tabIndex={0}
    >
      <div className="kit-time-grid__grid">
        <div />
        {days.map((day) => (
          <div
            key={day.id}
            className={cx('kit-time-grid__head', day.current && 'kit-time-grid__head--current')}
            aria-current={day.current ? 'date' : undefined}
          >
            {day.label}
          </div>
        ))}
        <div className="kit-time-grid__hours" aria-hidden="true">
          {hours.map((hour) => (
            <span
              key={hour}
              className="kit-time-grid__hour"
              style={withVars(undefined, { '--_at': hour - from })}
            >
              {hourLabel(hour)}
            </span>
          ))}
        </div>
        {days.map((day) => {
          const own = items.filter((item) => item.day === day.id);
          const placed = placeSlots(own, from);
          return (
            <div key={day.id} className="kit-time-grid__day">
              <div className="kit-time-grid__rules" aria-hidden="true">
                {hours.map((hour) => (
                  <span
                    key={hour}
                    className="kit-time-grid__rule"
                    style={withVars(undefined, { '--_at': hour - from })}
                  />
                ))}
              </div>
              <ol className="kit-time-grid__list" aria-label={day.label}>
                {placed.map((spot) => {
                  const item = own.find((candidate) => candidate.id === spot.id);
                  return (
                    <li
                      key={spot.id}
                      className="kit-time-grid__slot"
                      aria-current={item?.current ? 'time' : undefined}
                      style={withVars(undefined, {
                        '--_at': spot.top,
                        '--_span': spot.height,
                        '--_lane': spot.lane,
                        '--_lanes': spot.lanes,
                      })}
                    >
                      <div
                        className={cx(
                          'kit-time-grid__item',
                          item?.current && 'kit-time-grid__item--current',
                          item?.bare && 'kit-time-grid__item--bare',
                        )}
                      >
                        {item?.content}
                      </div>
                    </li>
                  );
                })}
                {now?.day === day.id ? (
                  <li
                    className="kit-time-grid__now"
                    style={withVars(undefined, { '--_at': toHours(now.time) - from })}
                  >
                    <span className="kit-visually-hidden">Now, {now.time}</span>
                  </li>
                ) : null}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
