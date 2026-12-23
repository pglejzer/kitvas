import { type HTMLAttributes, type ReactNode, useRef } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { useRevealOnScroll } from '../../shared/reveal/reveal.ts';
import { withVars } from '../../shared/style/style.ts';

export type RevealProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  children: ReactNode;
  /** How the content comes in. */
  effect?: 'rise' | 'fade' | 'scale';
  /** Milliseconds to wait before the entrance starts. */
  delay?: number;
};

export function Reveal({
  children,
  effect = 'rise',
  delay = 0,
  className,
  style,
  ...rest
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  useRevealOnScroll(ref);
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('kit-reveal', `kit-reveal--${effect}`, className)}
      style={withVars(style, { '--_delay': `${delay}ms` })}
    >
      {children}
    </div>
  );
}
