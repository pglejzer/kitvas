import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../core/cx.ts';
import { Icon } from '../display/Icon.tsx';

type Base = Omit<ComponentPropsWithRef<'a'>, 'href' | 'children'> & {
  href: string;
  children: ReactNode;
};

export type LinkProps = Base &
  (
    | {
        /** Opens in a new tab, with an icon and a hidden note for assistive technology. */
        external?: boolean;
        trailing?: undefined;
      }
    | {
        external?: false;
        /** An icon after the text that slides a few px right on hover and focus. */
        trailing: 'arrow' | 'chevron';
      }
  );

export function Link({
  href,
  external = false,
  trailing,
  className,
  children,
  ...rest
}: LinkProps) {
  return (
    <a
      {...rest}
      href={href}
      className={cx('kit-link', trailing && 'kit-link--trailing', className)}
      target={external ? '_blank' : rest.target}
      rel={external ? 'noreferrer' : rest.rel}
    >
      {children}
      {external ? (
        <>
          {/* A word joiner: the line never breaks between the last word and the icon. */}
          {'⁠'}
          <Icon name="external" size={12} className="kit-link__icon" />
          <span className="kit-visually-hidden"> (opens in a new tab)</span>
        </>
      ) : null}
      {trailing ? (
        <>
          {'⁠'}
          <Icon
            name={trailing === 'arrow' ? 'arrow-right' : 'chevron-right'}
            size={14}
            className="kit-link__icon kit-link__trailing"
          />
        </>
      ) : null}
    </a>
  );
}
