import type { ComponentPropsWithoutRef } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';

export type NavItem = { id: string; label: string; icon?: IconName; href?: string; count?: number };

export type NavProps = Omit<ComponentPropsWithoutRef<'nav'>, 'onChange'> & {
  /** The accessible name of the navigation. */
  label: string;
  items: NavItem[];
  value?: string;
  onChange?: (id: string) => void;
  /** `bar` is a phone's bottom bar of up to five items, shown up to 768 px only. */
  /** `row` is the links of an app's top bar in one row; the current one is marked. */
  variant?: 'rail' | 'list' | 'bar' | 'row';
};

export function Nav({
  label,
  items,
  value,
  onChange,
  variant = 'list',
  className,
  ...rest
}: NavProps) {
  const rail = variant === 'rail';
  const bar = variant === 'bar';
  return (
    <nav {...rest} aria-label={label} className={cx('kit-nav', `kit-nav--${variant}`, className)}>
      <ul className="kit-nav__list">
        {items.map((item) => {
          const chosen = item.id === value;
          const content = bar ? (
            <>
              <span className="kit-nav__mark">
                {item.icon ? <Icon name={item.icon} /> : null}
                {item.count !== undefined ? (
                  <span className="kit-nav__count">{item.count}</span>
                ) : null}
              </span>
              <span className="kit-nav__label">{item.label}</span>
            </>
          ) : (
            <>
              {item.icon ? <Icon name={item.icon} /> : null}
              <span className={rail ? 'kit-visually-hidden' : 'kit-nav__label'}>{item.label}</span>
              {!rail && item.count !== undefined ? (
                <>
                  {' '}
                  <span className="kit-nav__count">{item.count}</span>
                </>
              ) : null}
            </>
          );
          const common = {
            className: cx('kit-nav__item', chosen && 'kit-nav__item--chosen'),
            title: rail ? item.label : undefined,
            onClick: () => onChange?.(item.id),
          };
          return (
            <li key={item.id}>
              {item.href ? (
                <a {...common} href={item.href} aria-current={chosen ? 'page' : undefined}>
                  {content}
                </a>
              ) : (
                <button {...common} type="button" aria-current={chosen ? 'true' : undefined}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
