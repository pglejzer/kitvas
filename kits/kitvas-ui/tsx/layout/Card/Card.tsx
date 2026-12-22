import type { HTMLAttributes } from 'react';
import { cx } from '../../shared/cx/cx.ts';

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article';
  /** With it the whole card is one link and `as` is ignored. */
  href?: string;
  /** `md` is 16 px, `lg` is 24 px. */
  padding?: 'none' | 'md' | 'lg';
  /** The shadow under the card: none, a low one, or the island's. */
  elevation?: 'none' | 'low' | 'island';
};

export function Card({
  as: Tag = 'div',
  href,
  padding = 'md',
  elevation = 'none',
  className,
  ...rest
}: CardProps) {
  const classes = cx(
    'kit-card',
    href !== undefined && 'kit-card--link',
    padding !== 'none' && `kit-card--${padding}`,
    elevation !== 'none' && `kit-card--${elevation}`,
    className,
  );
  return href === undefined ? (
    <Tag {...rest} className={classes} />
  ) : (
    <a {...rest} href={href} className={classes} />
  );
}
