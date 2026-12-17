import { type ComponentPropsWithoutRef, type ReactNode, useState } from 'react';
import { IconButton } from '../action/IconButton.tsx';
import { cx } from '../core/cx.ts';
import { Drawer } from '../overlay/Drawer.tsx';

export type AppShellProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  /** What stands in the top bar. */
  header: ReactNode;
  /** The side navigation, usually a Nav. Up to 1024 px it opens in a drawer. */
  nav: ReactNode;
  /** The name of the button that opens the navigation and of the drawer. */
  navLabel?: string;
  /** The page, drawn in a main element. */
  children: ReactNode;
};

export function AppShell({
  header,
  nav,
  navLabel = 'Menu',
  children,
  className,
  ...rest
}: AppShellProps) {
  const [open, setOpen] = useState(false);
  return (
    <div {...rest} className={cx('kit-app-shell', className)}>
      <header className="kit-app-shell__bar">
        <IconButton
          icon="menu"
          label={navLabel}
          className="kit-app-shell__menu"
          onClick={() => setOpen(true)}
        />
        {header}
      </header>
      <aside className="kit-app-shell__side">
        <div className="kit-app-shell__nav">{nav}</div>
      </aside>
      <main className="kit-app-shell__main">{children}</main>
      <Drawer
        side="start"
        open={open}
        title={navLabel}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a, button')) setOpen(false);
        }}
      >
        {nav}
      </Drawer>
    </div>
  );
}
