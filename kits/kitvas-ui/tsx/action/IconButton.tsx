import type { ComponentPropsWithRef } from 'react';
import { cx } from '../core/cx.ts';
import { Count } from '../display/Count.tsx';
import { Icon } from '../display/Icon.tsx';
import type { IconName } from '../display/icon-paths.ts';

export type IconButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  icon: IconName;
  /** The accessible name and the tooltip text. */
  label: string;
  /** The control height and width: 28, 36 or 44 px; `touch` is 36 px, and 44 px up to 768 px wide. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  variant?: 'plain' | 'soft' | 'outline';
  /** Sets aria-pressed: the button switches something on and off. */
  pressed?: boolean;
  /** Fills the icon, for a saved heart or a full star. */
  filled?: boolean;
  /** A count at the icon's top right corner, hidden from assistive technology; nothing at 0. */
  count?: number;
};

const ICON_SIZE = { sm: 16, md: 18, lg: 20, touch: 18 } as const;

export function IconButton({
  icon,
  label,
  size = 'sm',
  variant = 'plain',
  pressed,
  filled = false,
  count,
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cx(
        'kit-icon-button',
        `kit-icon-button--${variant}`,
        size !== 'sm' && `kit-icon-button--${size}`,
        className,
      )}
    >
      <Icon name={icon} size={ICON_SIZE[size]} filled={filled} />
      {count ? <Count value={count} className="kit-icon-button__count" aria-hidden /> : null}
    </button>
  );
}
