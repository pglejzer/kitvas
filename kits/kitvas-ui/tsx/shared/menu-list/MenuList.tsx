import { type KeyboardEvent, type RefObject, useEffect } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../cx/cx.ts';

export type MenuItem =
  | {
      id: string;
      label: string;
      icon?: IconName;
      danger?: boolean;
      disabled?: boolean;
      /** Makes the item a link to another page. */
      href?: string;
      /** The page the person is on: `aria-current` (`page` on a link) and the current mark. */
      current?: boolean;
    }
  | { separator: true };

const ENABLED = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])';

/** A separator has no id: its key is the item it follows. */
const keyed = (items: MenuItem[]): { item: MenuItem; key: string }[] => {
  let last = 'start';
  return items.map((item) => {
    if ('separator' in item) return { item, key: `after-${last}` };
    last = item.id;
    return { item, key: item.id };
  });
};

export type MenuListProps = {
  id?: string;
  label: string;
  items: MenuItem[];
  list: RefObject<HTMLDivElement | null>;
  /** Tab leaves the list. */
  onLeave: () => void;
  onChoose: (id: string) => void;
};

/**
 * The open list of `Menu` and of `ContextMenu`: it takes the focus when it is drawn and moves it by
 * the arrow keys. The caller draws it only while it is open, places it and closes it.
 */
export function MenuList({ id, label, items, list, onLeave, onChoose }: MenuListProps) {
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(ENABLED)?.focus();
  }, [list]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(ENABLED));
    const focused = document.activeElement;
    const index = focused instanceof HTMLElement ? buttons.indexOf(focused) : -1;
    const target =
      event.key === 'ArrowDown'
        ? (index + 1) % buttons.length
        : event.key === 'ArrowUp'
          ? (index - 1 + buttons.length) % buttons.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : -1;
    if (event.key === 'Tab') onLeave();
    if (target < 0) return;
    event.preventDefault();
    buttons[target]?.focus();
  };

  return (
    <div
      ref={list}
      id={id}
      popover="manual"
      role="menu"
      aria-label={label}
      className="kit-menu__list"
      onKeyDown={onKeyDown}
    >
      {keyed(items).map(({ item, key }) =>
        'separator' in item ? (
          <hr key={key} className="kit-menu__separator" />
        ) : item.href !== undefined ? (
          <a
            key={key}
            href={item.disabled ? undefined : item.href}
            role="menuitem"
            tabIndex={-1}
            aria-disabled={item.disabled ? true : undefined}
            aria-current={item.current ? 'page' : undefined}
            className={cx('kit-menu__item', item.danger && 'kit-menu__item--danger')}
            onClick={() => onChoose(item.id)}
          >
            {item.icon ? <Icon name={item.icon} /> : null}
            <span className="kit-menu__label">{item.label}</span>
          </a>
        ) : (
          <button
            key={key}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={item.disabled}
            aria-current={item.current ? 'true' : undefined}
            className={cx('kit-menu__item', item.danger && 'kit-menu__item--danger')}
            onClick={() => onChoose(item.id)}
          >
            {item.icon ? <Icon name={item.icon} /> : null}
            <span className="kit-menu__label">{item.label}</span>
          </button>
        ),
      )}
    </div>
  );
}
