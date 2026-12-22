import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type ContainerProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'main' | 'header' | 'footer';
  /**
   * `wide` (the window less 32 px a side, at most 1920 px) for a screen a person works in: a
   * dashboard, a list, charts. `page` (1440 px) for a page that is read or filled in. Every Band and
   * Container of one page has the same width.
   */
  width?: 'page' | 'wide';
};

export function Container({ as: Tag = 'div', width = 'page', className, ...rest }: ContainerProps) {
  const classes = cx('kit-container', width === 'wide' && 'kit-container--wide', className);
  return <Tag {...rest} className={classes} />;
}
