import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type DescriptionListProps = Omit<HTMLAttributes<HTMLDListElement>, 'children'> & {
  /** `strong` marks the total of a summary. */
  items: { term: string; value: ReactNode; strong?: boolean }[];
  /** `between`: the value at the end of the line; `beside`: terms and values in two columns; `above`: each value under its term. */
  layout?: 'between' | 'beside' | 'above';
};

export function DescriptionList({
  items,
  layout = 'beside',
  className,
  ...rest
}: DescriptionListProps) {
  return (
    <dl {...rest} className={cx('kit-facts', `kit-facts--${layout}`, className)}>
      {items.map((item) => (
        <div
          key={item.term}
          className={cx('kit-facts__item', item.strong && 'kit-facts__item--strong')}
        >
          <dt className="kit-facts__term">{item.term}</dt>
          <dd className="kit-facts__value">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
