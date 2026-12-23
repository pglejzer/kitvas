import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { type Space, spaceVar, withVars } from '../../shared/style/style.ts';

export type InverseProps = HTMLAttributes<HTMLDivElement> & {
  padding?: Space | 'none';
  /** `flip` takes the other theme's colours; `dark` stays dark in both themes. */
  scheme?: 'flip' | 'dark';
};

export function Inverse({
  padding = '16',
  scheme = 'flip',
  className,
  style,
  ...rest
}: InverseProps) {
  return (
    <div
      {...rest}
      className={cx('kit-inverse', scheme === 'dark' && 'kit-inverse--dark', className)}
      style={withVars(style, { '--_pad': spaceVar(padding) })}
    />
  );
}
