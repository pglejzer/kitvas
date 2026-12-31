import { type ComponentPropsWithoutRef, type ReactNode, useState } from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { Drawer } from '../../overlay/Drawer/Drawer.tsx';
import { cx } from '../../shared/cx/cx.ts';

export type NavDrawerProps = Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'onClick'> & {
  /** The name of the button and of the drawer. */
  label?: string;
  /** What the drawer holds, usually a Nav. A press on a link or a button in it closes it. */
  children: ReactNode;
  /** The name of the drawer's close button. */
  closeLabel?: string;
  /** The button shows up to 768 px (`phone`) or up to 1024 px (`tablet`). */
  upTo?: 'phone' | 'tablet';
};

export function NavDrawer({
  label = 'Menu',
  children,
  closeLabel,
  upTo = 'phone',
  className,
  ...rest
}: NavDrawerProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        {...rest}
        icon="menu"
        label={label}
        size="touch"
        className={cx('kit-nav-drawer', upTo === 'tablet' && 'kit-nav-drawer--tablet', className)}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      />
      <Drawer
        side="start"
        open={open}
        title={label}
        {...(closeLabel === undefined ? {} : { closeLabel })}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a, button')) setOpen(false);
        }}
      >
        {children}
      </Drawer>
    </>
  );
}
