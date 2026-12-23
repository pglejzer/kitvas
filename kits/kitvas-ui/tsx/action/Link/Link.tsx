import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';

type Shared = {
  children: ReactNode;
  /** The link's area covers the Card it stands in, so the whole card opens it. */
  cover?: boolean;
};

type Extra =
  | {
      /** Opens in a new tab, with an icon and a hidden note for assistive technology. */
      external?: boolean;
      trailing?: undefined;
    }
  | {
      external?: false;
      /** An icon after the text that slides a few px right on hover and focus. */
      trailing: 'arrow' | 'chevron';
    };

/** Without `href` and with `onClick` it is a button with a link's look, for a view of the same page. */
export type LinkProps =
  | (Shared & Extra & Omit<ComponentPropsWithRef<'a'>, 'href' | 'children'> & { href: string })
  | (Shared &
      Omit<ComponentPropsWithRef<'button'>, 'children'> & {
        href?: undefined;
        onClick: NonNullable<ComponentPropsWithRef<'button'>['onClick']>;
      });

export function Link(props: LinkProps) {
  if (props.href === undefined) {
    const { cover, className, children, type = 'button', ...rest } = props;
    return (
      <button
        {...rest}
        type={type}
        className={cx('kit-link', 'kit-link--button', cover && 'kit-link--cover', className)}
      >
        {children}
      </button>
    );
  }
  const { href, external = false, trailing, cover, className, children, ...rest } = props;
  return (
    <a
      {...rest}
      href={href}
      className={cx(
        'kit-link',
        trailing && 'kit-link--trailing',
        cover && 'kit-link--cover',
        className,
      )}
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
