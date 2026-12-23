import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { NavDrawer } from '../../navigation/NavDrawer/NavDrawer.tsx';
import { cx } from '../../shared/cx/cx.ts';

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
  return (
    <div {...rest} className={cx('kit-app-shell', className)}>
      <header className="kit-app-shell__bar">
        <NavDrawer label={navLabel}>{nav}</NavDrawer>
        {header}
      </header>
      <aside className="kit-app-shell__side">
        <div className="kit-app-shell__nav">{nav}</div>
      </aside>
      <main className="kit-app-shell__main">{children}</main>
    </div>
  );
}
