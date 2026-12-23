import {
  type ComponentPropsWithoutRef,
  cloneElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';

const OPEN_AFTER = 300;
const CLOSE_AFTER = 150;

export type HoverCardProps = Omit<ComponentPropsWithoutRef<'span'>, 'children' | 'content'> & {
  /** Names the panel for assistive technology. */
  label: string;
  /** What the panel holds; it may hold links and buttons. */
  content: ReactNode;
  /** The one focusable element the card is about. */
  children: ReactElement<{ 'aria-expanded'?: boolean; 'aria-haspopup'?: 'dialog' }>;
  placement?: 'bottom-start' | 'bottom-end';
};

export function HoverCard({
  label,
  content,
  children,
  placement = 'bottom-start',
  className,
  ...rest
}: HoverCardProps) {
  const [shown, setShown] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useFloating(shown, wrapper, panel, placement === 'bottom-end' ? 'end' : 'start');

  const later = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(next), delay);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useDismiss(shown, wrapper, () => {
    window.clearTimeout(timer.current);
    setShown(false);
  });

  return (
    // The wrapper only listens: the child keeps the focus and the role.
    <span
      {...rest}
      ref={wrapper}
      className={cx('kit-hovercard', className)}
      onMouseEnter={() => later(true, OPEN_AFTER)}
      onMouseLeave={() => later(false, CLOSE_AFTER)}
      onFocus={() => later(true, 0)}
      onBlur={(event) => {
        if (!wrapper.current?.contains(event.relatedTarget)) later(false, CLOSE_AFTER);
      }}
      onPointerDown={(event) => {
        if (event.pointerType === 'touch') later(true, 0);
      }}
    >
      {cloneElement(children, { 'aria-haspopup': 'dialog', 'aria-expanded': shown })}
      {shown ? (
        <div
          ref={panel}
          popover="manual"
          role="dialog"
          aria-label={label}
          className="kit-hovercard__panel"
        >
          {content}
        </div>
      ) : null}
    </span>
  );
}
