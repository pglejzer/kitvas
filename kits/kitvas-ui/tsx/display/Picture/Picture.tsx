import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { withVars } from '../../shared/style/style.ts';
import { Icon } from '../Icon/Icon.tsx';

export type PictureProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  /** What the picture shows: the alternative text, and the words under the icon where there is no picture yet. */
  label: string;
  /** The picture; without it a box of the same proportions stands in its place. */
  src?: string | undefined;
  /**
   * Width to height. `own` takes the picture's own proportions; `fill` is as high as the place the
   * box stands in.
   */
  ratio?: '16/9' | '2/1' | '3/2' | '4/3' | '1/1' | '3/4' | 'own' | 'fill';
  /** When the browser fetches the picture. */
  loading?: 'eager' | 'lazy';
  /** Makes the whole picture one button, named by `label`. */
  onPress?: () => void;
  /** Black ink on paper: grayscale, more contrast, over a white ground. */
  print?: boolean;
  /**
   * `white` is for a photo made on white, such as a product's: a light ground in every theme.
   * `blend` is for such a photo that lies on a coloured ground: no box, only the thing.
   * `cutout` is for a picture whose own ground is see-through: no box, in every theme.
   */
  ground?: 'none' | 'white' | 'blend' | 'cutout';
  radius?: 'none' | 'lg';
  /** `cover` fills the box and crops; `contain` shows the whole picture. */
  fit?: 'cover' | 'contain';
  /** The point of the photo that stays in view when it is cropped, as `object-position` takes it. */
  focus?: string;
  /** How many times larger than the box the photo is drawn, around `focus`. */
  zoom?: number;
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
  focus = '50% 50%',
  zoom = 1,
  loading,
  onPress,
  className,
  style,
  ...rest
}: PictureProps) {
  const classes = cx(
    'kit-picture',
    radius === 'none' && 'kit-picture--square',
    print && 'kit-picture--print',
    ground === 'white' && 'kit-picture--white',
    ground === 'blend' && 'kit-picture--blend',
    ground === 'cutout' && 'kit-picture--cutout',
    fit === 'contain' && 'kit-picture--contain',
    ratio === 'own' && 'kit-picture--own',
    ratio === 'fill' && 'kit-picture--fill',
    className,
  );
  const frame = withVars(style, {
    // A missing picture has no proportions of its own.
    '--_ratio': ratio === 'own' ? '3/2' : ratio,
    '--_focus': focus,
    '--_zoom': zoom,
  });
  const press = onPress ? (
    <button
      type="button"
      className="kit-picture__press"
      aria-label={label}
      onClick={(event) => {
        // Safari does not focus a pressed button; a dialog returns the focus to it on close.
        event.currentTarget.focus();
        onPress();
      }}
    />
  ) : null;
  if (src) {
    return (
      <div {...rest} className={classes} style={frame}>
        {/* The button says the name, once. */}
        <img className="kit-picture__image" src={src} alt={press ? '' : label} loading={loading} />
        {press}
      </div>
    );
  }
  return (
    // A button inside an image is hidden from assistive technology, so then the box is no image.
    <div
      {...rest}
      className={classes}
      style={frame}
      {...(press ? {} : { role: 'img', 'aria-label': label })}
    >
      <Icon name="image" size={24} />
      <span className="kit-picture__label" aria-hidden="true">
        {label}
      </span>
      {press}
    </div>
  );
}
