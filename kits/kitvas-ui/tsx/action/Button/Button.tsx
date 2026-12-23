import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';

type Look = {
  variant?: 'solid' | 'soft' | 'outline' | 'plain';
  /** The control height: 28, 36 or 44 px; `touch` is 36 px, and 44 px up to 768 px wide. */
  size?: 'sm' | 'md' | 'lg' | 'touch';
  tone?: 'neutral' | 'accent' | 'danger';
  /** `pill` makes the radius full. */
  shape?: 'pill';
  children: ReactNode;
};

/** With `href` the button is a link to another page and renders an `<a>` with the same look. */
export type ButtonProps =
  | (Look & Omit<ComponentPropsWithRef<'button'>, 'children'> & { href?: undefined })
  | (Look &
      Omit<ComponentPropsWithRef<'a'>, 'children' | 'href'> & { href: string; disabled?: boolean });

const classes = (
  variant: Look['variant'] = 'solid',
  size: Look['size'] = 'sm',
  tone: Look['tone'] = 'neutral',
  shape?: Look['shape'],
  className?: string,
): string =>
  cx(
    'kit-button',
    `kit-button--${variant}`,
    `kit-button--${tone}`,
    size !== 'sm' && `kit-button--${size}`,
    shape && `kit-button--${shape}`,
    className,
  );

export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const { variant, size, tone, shape, className, children, href, disabled, ...rest } = props;
    return (
      <a
        {...rest}
        href={disabled ? undefined : href}
        role={disabled ? 'link' : rest.role}
        aria-disabled={disabled ? true : undefined}
        tabIndex={disabled ? -1 : rest.tabIndex}
        className={classes(variant, size, tone, shape, className)}
      >
        {children}
      </a>
    );
  }
  const { variant, size, tone, shape, type = 'button', className, children, ...rest } = props;
  return (
    <button {...rest} type={type} className={classes(variant, size, tone, shape, className)}>
      {children}
    </button>
  );
}
