import { Children, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';

export type ListProps = Omit<HTMLAttributes<HTMLUListElement | HTMLOListElement>, 'children'> & {
  items: ReactNode[];
  /** `number` draws an ordered list. */
  marker?: 'dot' | 'check' | 'number';
  /** The index of the chosen item; with `onChoose` each item is a button. */
  chosen?: number;
  /** Called with the index of the item that was pressed. */
  onChoose?: (index: number) => void;
};

export function List({ items, marker = 'dot', chosen, onChoose, className, ...rest }: ListProps) {
  const pickable = onChoose !== undefined;
  const Tag = marker === 'number' ? 'ol' : 'ul';
  return (
    <Tag
      {...rest}
      className={cx('kit-list', pickable ? 'kit-list--pick' : `kit-list--${marker}`, className)}
    >
      {Children.map(items, (item, index) => {
        const body = (
          <>
            {pickable ? null : marker === 'check' ? (
              <Icon name="check" className="kit-list__mark" />
            ) : (
              <span className="kit-list__mark" aria-hidden="true" />
            )}
            <span className="kit-list__text">{item}</span>
          </>
        );
        return (
          <li className="kit-list__item">
            {pickable ? (
              <button
                type="button"
                className="kit-list__button"
                aria-current={chosen === index ? 'true' : undefined}
                onClick={() => onChoose(index)}
              >
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </Tag>
  );
}
