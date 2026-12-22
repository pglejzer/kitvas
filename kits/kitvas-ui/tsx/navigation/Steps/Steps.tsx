import type { ComponentPropsWithoutRef } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';

export type Step = { id: string; label: string };

export type StepsProps = ComponentPropsWithoutRef<'ol'> & {
  /** The accessible name of the list. */
  label: string;
  items: Step[];
  /** The id of the step the person is on; the steps before it are done. Without it every step is done. */
  current?: string;
  /** The hidden word that tells a step is done. */
  doneLabel?: string;
};

export function Steps({
  label,
  items,
  current,
  doneLabel = 'done',
  className,
  ...rest
}: StepsProps) {
  const at = current === undefined ? items.length : items.findIndex((item) => item.id === current);
  return (
    <ol {...rest} aria-label={label} className={cx('kit-steps', className)}>
      {items.map((item, index) => {
        const state = index < at ? 'done' : index === at ? 'current' : 'next';
        return (
          <li
            key={item.id}
            className={cx('kit-steps__item', `kit-steps__item--${state}`)}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="kit-steps__mark" aria-hidden="true">
              {state === 'done' ? <Icon name="check" size={14} /> : index + 1}
            </span>
            <span className="kit-steps__label">
              {item.label}
              {state === 'done' ? <span className="kit-visually-hidden"> {doneLabel}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
