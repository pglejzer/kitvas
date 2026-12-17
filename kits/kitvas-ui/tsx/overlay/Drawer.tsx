import type { ReactNode } from 'react';
import { cx } from '../core/cx.ts';
import { Dialog, type DialogProps } from './Dialog.tsx';

export type DrawerProps = Omit<DialogProps, 'size' | 'children'> & {
  /** The edge it is pinned to. `bottom` is a sheet for a phone. */
  side?: 'start' | 'end' | 'bottom';
  children: ReactNode;
};

export function Drawer({ side = 'end', className, onClick, onClose, ...rest }: DrawerProps) {
  return (
    <Dialog
      {...rest}
      onClose={onClose}
      className={cx('kit-drawer', `kit-drawer--${side}`, className)}
      onClick={(event) => {
        onClick?.(event);
        if (event.target === event.currentTarget) onClose();
      }}
    />
  );
}
