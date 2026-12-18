import type { HTMLAttributes } from 'react';
import { cx } from '../core/cx.ts';
import { withVars } from '../core/style.ts';

const TAGS = { 1: 'h1', 2: 'h2', 3: 'h3', 4: 'h4' } as const;
const SIZES = { 1: '3xl', 2: '2xl', 3: 'xl', 4: 'lg' } as const;

type Step =
  | 'xs'
  | 'sm'
  | 'label'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | '3xl'
  | '4xl'
  | '5xl'
  | '6xl'
  | '7xl'
  | '8xl'
  | '9xl';

export type HeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  level: 1 | 2 | 3 | 4;
  /** Any step of the font size scale. Defaults to the size that matches the level. */
  size?: Step;
  /** The size up to 768px wide, a step of the same scale. */
  phoneSize?: Step;
  /** The font weight; bold is the default. */
  weight?: 'regular' | 'medium' | 'bold';
};

export function Heading({
  level,
  size = SIZES[level],
  phoneSize,
  weight = 'bold',
  className,
  style,
  ...rest
}: HeadingProps) {
  const Tag = TAGS[level];
  return (
    <Tag
      {...rest}
      className={cx(
        'kit-heading',
        `kit-heading--${size}`,
        weight !== 'bold' && `kit-heading--${weight}`,
        phoneSize && 'kit-heading--phone',
        className,
      )}
      style={
        phoneSize
          ? withVars(style, { '--_phone-size': `var(--kit-font-size-${phoneSize})` })
          : style
      }
    />
  );
}
