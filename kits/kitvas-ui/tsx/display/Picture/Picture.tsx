import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { Icon } from '../Icon/Icon.tsx';

export type PictureProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  /** What the picture shows: the alternative text, and the words under the icon where there is no picture yet. */
  label: string;
  /** The picture; without it a box of the same proportions stands in its place. */
  src?: string | undefined;
  /** Width to height. */
  ratio?: '16/9' | '3/2' | '4/3' | '1/1' | '3/4';
  /** Black ink on paper: grayscale, more contrast, over a white ground. */
  print?: boolean;
  /** `white` is for a photo made on white, such as a product's: a light ground in every theme. */
  ground?: 'none' | 'white';
  radius?: 'none' | 'lg';
  /** `cover` fills the box and crops; `contain` shows the whole picture. */
  fit?: 'cover' | 'contain';
};

/** A picture in a box of fixed proportions, and the place for it when there is none yet. */
export function Picture({
  label,
  src,
  ratio = '3/2',
  print = false,
  ground = 'none',
  radius = 'lg',
  fit = 'cover',
  className,
  style,
  ...rest
}: PictureProps) {
  const classes = cx(
    'kit-picture',
    radius === 'none' && 'kit-picture--square',
    print && 'kit-picture--print',
    ground === 'white' && 'kit-picture--white',
    fit === 'contain' && 'kit-picture--contain',
    className,
  );
  const frame = withVars(style, { '--_ratio': ratio });
  if (src) {
    return (
      <div {...rest} className={classes} style={frame}>
        <img className="kit-picture__image" src={src} alt={label} />
      </div>
    );
  }
  return (
    <div {...rest} className={classes} style={frame} role="img" aria-label={label}>
      <Icon name="image" size={24} />
      <span className="kit-picture__label" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}
