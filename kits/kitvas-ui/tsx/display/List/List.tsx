import { Children, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';

export type ListProps = Omit<HTMLAttributes<HTMLUListElement | HTMLOListElement>, 'children'> & {
  items: ReactNode[];
  /** `number` draws an ordered list; `none` draws no mark and leaves no room for one. */
  marker?: 'dot' | 'check' | 'number' | 'none';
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
      // Safari drops the list role of a list without its own markers.
      role="list"
      className={cx('kit-list', pickable ? 'kit-list--pick' : `kit-list--${marker}`, className)}
    >
      {Children.map(items, (item, index) => {
        const body = (
          <>
            {pickable || marker === 'none' ? null : marker === 'check' ? (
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
