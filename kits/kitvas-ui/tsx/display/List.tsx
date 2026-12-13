import { Children, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../core/cx.ts';
import { Icon } from './Icon.tsx';

export type ListProps = Omit<HTMLAttributes<HTMLUListElement>, 'children'> & {
  items: ReactNode[];
  marker?: 'dot' | 'check';
};

export function List({ items, marker = 'dot', className, ...rest }: ListProps) {
  return (
    <ul {...rest} className={cx('kit-list', `kit-list--${marker}`, className)}>
      {Children.map(items, (item) => (
        <li className="kit-list__item">
          {marker === 'check' ? (
            <Icon name="check" className="kit-list__mark" />
          ) : (
            <span className="kit-list__mark" aria-hidden="true" />
          )}
          <span className="kit-list__text">{item}</span>
        </li>
      ))}
    </ul>
  );
}
