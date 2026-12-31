import type { ComponentPropsWithRef } from 'react';
import { Count } from '../../display/Count/Count.tsx';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';

type Look = {
  icon: IconName;
  /** The accessible name and the tooltip text. */
  label: string;
  /** The control height and width: 28, 36 or 44 px; `touch` is 36 px, and 44 px up to 768 px wide. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  /** `solid` is the accent fill, for the one main action where only an icon fits. */
  variant?: 'plain' | 'soft' | 'outline' | 'solid';
  /** Fills the icon, for a saved heart or a full star. */
  filled?: boolean;
  /** A count at the icon's top right corner, hidden from assistive technology; nothing at 0. */
  count?: number;
};

/** With `href` the button is a link to another page and renders an `<a>` with the same look. */
export type IconButtonProps =
  | (Look &
      Omit<ComponentPropsWithRef<'button'>, 'children'> & {
        href?: undefined;
        /** Sets aria-pressed: the button switches something on and off. */
        pressed?: boolean;
      })
  | (Look & Omit<ComponentPropsWithRef<'a'>, 'children' | 'href'> & { href: string });

const ICON_SIZE = { sm: 16, md: 18, lg: 20, touch: 18 } as const;

export function IconButton({
  icon,
  label,
  size = 'sm',
  variant = 'plain',
  filled = false,
  count,
  className,
  ...rest
}: IconButtonProps) {
  const classes = cx(
    'kit-icon-button',
    `kit-icon-button--${variant}`,
    size !== 'sm' && `kit-icon-button--${size}`,
    className,
  );
  const inner = (
    <>
      <Icon name={icon} size={ICON_SIZE[size]} filled={filled} />
      {count ? <Count value={count} className="kit-icon-button__count" aria-hidden /> : null}
    </>
  );
  if (rest.href !== undefined) {
    const { href, ...linkRest } = rest;
    return (
      <a {...linkRest} href={href} aria-label={label} title={label} className={classes}>
        {inner}
      </a>
    );
  }
  const { pressed, type = 'button', ...buttonRest } = rest;
  return (
    <button
      {...buttonRest}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={classes}
    >
      {inner}
    </button>
  );
}
