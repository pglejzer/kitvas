import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Avatar } from '../Avatar/Avatar.tsx';

export type QuoteProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
  /** What was said, without quotation marks. */
  children: ReactNode;
  name: string;
  /** Their role or company. */
  about?: string;
  /** A picture of them. */
  avatar?: string;
  /** The words are 2xl or 4xl, and one step smaller on a phone. */
  size?: 'md' | 'lg';
  /** A line that marks the words as a sample. */
  note?: string;
};

export function Quote({
  children,
  name,
  about,
  avatar,
  size = 'lg',
  note,
  className,
  ...rest
}: QuoteProps) {
  return (
    <figure {...rest} className={cx('kit-quote', `kit-quote--${size}`, className)}>
      <blockquote className="kit-quote__text">{children}</blockquote>
      <figcaption className="kit-quote__by">
        {avatar ? <Avatar name={name} src={avatar} size="md" aria-hidden="true" /> : null}
        <span className="kit-quote__who">
          <span className="kit-quote__name">{name}</span>
          {about ? <span className="kit-quote__about">{about}</span> : null}
        </span>
        {note ? <span className="kit-quote__note">{note}</span> : null}
      </figcaption>
    </figure>
  );
}
