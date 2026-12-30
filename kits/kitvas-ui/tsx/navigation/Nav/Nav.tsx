import type { ComponentPropsWithoutRef } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';
import { NavMore } from './NavMore.tsx';

export type NavItem = {
  id: string;
  label: string;
  icon?: IconName;
  href?: string;
  count?: number;
  /** The places under this one, one level deep; `row` and `list` draw them. */
  items?: NavItem[];
};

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
  const row = variant === 'row';

  const contentOf = (item: NavItem) =>
    bar ? (
      <>
        <span className="kit-nav__mark">
          {item.icon ? <Icon name={item.icon} /> : null}
          {item.count !== undefined ? <span className="kit-nav__count">{item.count}</span> : null}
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

  const classOf = (item: NavItem) => {
    // A row hides its places in a list, so the one above the chosen place carries the mark.
    const marked = item.id === value || (row && item.items?.some((child) => child.id === value));
    return cx('kit-nav__item', marked && 'kit-nav__item--chosen');
  };

  const common = (item: NavItem) => ({
    className: classOf(item),
    title: rail ? item.label : undefined,
    onClick: () => onChange?.(item.id),
  });

  const link = (item: NavItem, href: string) => (
    <a {...common(item)} href={href} aria-current={item.id === value ? 'page' : undefined}>
      {contentOf(item)}
    </a>
  );

  const place = (item: NavItem) =>
    item.href ? (
      link(item, item.href)
    ) : (
      <button {...common(item)} type="button" aria-current={item.id === value ? 'true' : undefined}>
        {contentOf(item)}
      </button>
    );

  return (
    <nav {...rest} aria-label={label} className={cx('kit-nav', `kit-nav--${variant}`, className)}>
      <ul className="kit-nav__list">
        {items.map((item) =>
          row && item.items ? (
            <NavMore
              key={item.id}
              label={item.label}
              places={item.items.map(({ id, label, icon, href }) => ({
                id,
                label,
                ...(icon && { icon }),
                ...(href && { href }),
                current: id === value,
              }))}
              link={item.href ? link(item, item.href) : undefined}
              content={contentOf(item)}
              className={item.href ? 'kit-nav__item' : classOf(item)}
              current={item.id === value}
              onChange={onChange}
            />
          ) : (
            <li key={item.id}>
              {place(item)}
              {variant === 'list' && item.items ? (
                <ul className="kit-nav__list kit-nav__sub">
                  {item.items.map((child) => (
                    <li key={child.id}>{place(child)}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
