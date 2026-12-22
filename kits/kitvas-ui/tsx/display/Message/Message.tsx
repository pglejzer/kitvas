import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Avatar } from '../Avatar/Avatar.tsx';

export type MessageProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  /** Who wrote it: the name beside the picture and the source of the initials. */
  author: string;
  /** The picture, as Avatar takes it; without it the initials show. */
  src?: string;
  time?: string;
  /** A role, or what the message did. */
  note?: string;
  children: ReactNode;
  /** A drawing, a file or a quote, in its own quiet frame under the words. */
  attachment?: ReactNode;
  /** At the end of the head line. */
  actions?: ReactNode;
};

export function Message({
  author,
  src,
  time,
  note,
  children,
  attachment,
  actions,
  className,
  ...rest
}: MessageProps) {
  return (
    <div {...rest} className={cx('kit-message', className)}>
      <Avatar name={author} src={src} size="md" />
      <div className="kit-message__body">
        <div className="kit-message__head">
          <strong className="kit-message__author">{author}</strong>
          {note ? <span className="kit-message__meta">{note}</span> : null}
          {time ? <span className="kit-message__meta">{time}</span> : null}
          {actions ? <div className="kit-message__actions">{actions}</div> : null}
        </div>
        <div className="kit-message__text">{children}</div>
        {attachment ? <div className="kit-message__attachment">{attachment}</div> : null}
      </div>
    </div>
  );
}
