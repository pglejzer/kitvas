import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';
import type { IconName } from '../Icon/icon-paths.ts';

export type TimelineItem = {
  id: string;
  title: ReactNode;
  /** When it happened, as it should read. */
  time?: string;
  content?: ReactNode;
  /** The mark is this icon in a round ground; without it, a dot. */
  icon?: IconName;
  tone?: 'neutral' | 'accent' | 'good' | 'review' | 'fix';
  /** The entry the person is on: its mark gets a ring. */
  current?: boolean;
};

export type TimelineProps = Omit<ComponentPropsWithoutRef<'ol'>, 'children'> & {
  /** The accessible name of the list. */
  label: string;
  items: TimelineItem[];
  /** `across` sets the entries in columns; up to 768 px wide it turns to `down`. */
  direction?: 'down' | 'across';
};

export function Timeline({ label, items, direction = 'down', className, ...rest }: TimelineProps) {
  return (
    <ol
      {...rest}
      aria-label={label}
      className={cx('kit-timeline', `kit-timeline--${direction}`, className)}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className={cx(
            'kit-timeline__item',
            `kit-timeline__item--${item.tone ?? 'neutral'}`,
            item.current && 'kit-timeline__item--current',
          )}
          aria-current={item.current ? 'true' : undefined}
        >
          <span
            className={cx('kit-timeline__mark', !item.icon && 'kit-timeline__mark--dot')}
            aria-hidden="true"
          >
            {item.icon ? <Icon name={item.icon} size={14} /> : null}
          </span>
          <div className="kit-timeline__body">
            {item.time ? <span className="kit-timeline__time">{item.time}</span> : null}
            <div className="kit-timeline__title">{item.title}</div>
            {item.content ? <div className="kit-timeline__content">{item.content}</div> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
