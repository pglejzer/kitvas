import { type ComponentPropsWithoutRef, type ReactNode, useId, useRef, useState } from 'react';
import { Button } from '../../action/Button/Button.tsx';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';
import { type MenuItem, MenuList } from '../../shared/menu-list/MenuList.tsx';

export type { MenuItem };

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

  useDismiss(open, root, (reason) => {
    setOpen(false);
    if (reason === 'escape') trigger.current?.focus();
  });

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
        <MenuList
          id={listId}
          label={label}
          items={items}
          list={list}
          onLeave={() => setOpen(false)}
          onChoose={choose}
        />
      ) : null}
    </div>
  );
}
