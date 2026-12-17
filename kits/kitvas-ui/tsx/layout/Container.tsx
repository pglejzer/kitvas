import type { HTMLAttributes } from 'react';
import { cx } from '../core/cx.ts';

export type ContainerProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'main' | 'header' | 'footer';
};

export function Container({ as: Tag = 'div', className, ...rest }: ContainerProps) {
  return <Tag {...rest} className={cx('kit-container', className)} />;
}
