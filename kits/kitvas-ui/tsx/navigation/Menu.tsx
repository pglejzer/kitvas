import {
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Button } from '../action/Button.tsx';
import { cx } from '../core/cx.ts';
import { Icon } from '../display/Icon.tsx';
import type { IconName } from '../display/icon-paths.ts';
import { useDismiss, useFloating } from '../overlay/dismiss.ts';

export type MenuItem =
  | {
      id: string;
      label: string;
      icon?: IconName;
      danger?: boolean;
      disabled?: boolean;
      /** Makes the item a link to another page. */
      href?: string;
      /** The page the person is on: `aria-current="page"` and the current mark. */
      current?: boolean;
    }
  | { separator: true };

const ENABLED = '[role="menuitem"]:not(:disabled):not([aria-disabled="true"])';

export type MenuProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onSelect'> & {
  /** The trigger's text; with `trigger` it is only the accessible name. */
  label: string;
  icon?: IconName;
  /** An Icon or an Avatar drawn in the button instead of the icon, the label and the chevron. */
  trigger?: ReactNode;
  variant?: 'outline' | 'soft' | 'plain';
  /** The button height: 28, 36 or 44 px; `touch` is 36 and 44 up to 768 px wide. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  items: MenuItem[];
  onSelect?: (id: string) => void;
};

/** A separator has no id: its key is the item it follows. */
const keyed = (items: MenuItem[]): { item: MenuItem; key: string }[] => {
  let last = 'start';
  return items.map((item) => {
    if ('separator' in item) return { item, key: `after-${last}` };
    last = item.id;
    return { item, key: item.id };
  });
};

export function Menu({
  label,
  icon,
  trigger: drawn,
  variant = 'outline',
  size = 'sm',
  items,
  onSelect,
  className,
  ...rest
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  useFloating(open, trigger, list, 'start');

  const enabled = (): HTMLElement[] =>
    Array.from(list.current?.querySelectorAll<HTMLElement>(ENABLED) ?? []);

  useDismiss(open, root, (reason) => {
    setOpen(false);
    if (reason === 'escape') trigger.current?.focus();
  });

  useEffect(() => {
    if (open) {
      list.current?.querySelector<HTMLElement>(ENABLED)?.focus();
    }
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    const buttons = enabled();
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
    if (event.key === 'Tab') setOpen(false);
    if (target < 0) return;
    event.preventDefault();
    buttons[target]?.focus();
  };

  const choose = (id: string) => {
    setOpen(false);
    trigger.current?.focus();
    onSelect?.(id);
  };

  return (
    <div
      {...rest}
      ref={root}
      className={cx('kit-menu', size === 'touch' && 'kit-menu--touch', className)}
    >
      <Button
        ref={trigger}
        variant={variant}
        size={size}
        aria-label={drawn !== undefined ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {drawn !== undefined ? (
          drawn
        ) : (
          <>
            {icon ? <Icon name={icon} /> : null}
            {label}
            <Icon name="chevron-down" />
          </>
        )}
      </Button>
      {open ? (
        <div
          ref={list}
          id={listId}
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
                onClick={() => choose(item.id)}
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
                className={cx('kit-menu__item', item.danger && 'kit-menu__item--danger')}
                onClick={() => choose(item.id)}
              >
                {item.icon ? <Icon name={item.icon} /> : null}
                <span className="kit-menu__label">{item.label}</span>
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
