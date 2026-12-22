import { cloneElement, type ReactElement, useEffect, useId, useRef, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { useFloating } from '../../shared/dismiss/dismiss.ts';

export type TooltipProps = {
  text: string;
  /** The one element the text describes. */
  children: ReactElement<{ 'aria-describedby'?: string; tabIndex?: number }>;
  /** Gives a child that takes no focus, such as a Text, a tab stop. */
  tabStop?: boolean;
  className?: string;
};

export function Tooltip({ text, children, tabStop = false, className }: TooltipProps) {
  const [shown, setShown] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const id = useId();
  useFloating(shown, wrapper, bubble, 'start');

  useEffect(() => {
    if (!shown) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShown(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shown]);

  const described = [children.props['aria-describedby'], id].filter(Boolean).join(' ');

  return (
    // The wrapper only listens: the described element keeps the focus and the role.
    <span
      ref={wrapper}
      className={cx('kit-tooltip', className)}
      onMouseEnter={() => setShown(true)}
      onMouseLeave={() => setShown(false)}
      onFocus={() => setShown(true)}
      onBlur={() => setShown(false)}
    >
      {cloneElement(children, {
        'aria-describedby': described,
        ...(tabStop ? { tabIndex: 0 } : {}),
      })}
      <span ref={bubble} id={id} role="tooltip" popover="manual" className="kit-tooltip__bubble">
        {text}
      </span>
    </span>
  );
}
