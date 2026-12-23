import { type HTMLAttributes, type ReactNode, useState } from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { cx } from '../../shared/cx/cx.ts';

export type MarqueeProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
  /** One copy of the content. */
  children: ReactNode;
  /** What moves, e.g. "Design systems": names the region and the pause button. */
  label: string;
  /** Seconds for one loop. */
  seconds?: number;
};

export function Marquee({ children, label, seconds = 40, className, ...rest }: MarqueeProps) {
  const [paused, setPaused] = useState(false);
  return (
    <section
      {...rest}
      aria-label={label}
      className={cx('kit-marquee', paused && 'kit-marquee--paused', className)}
    >
      <div className="kit-marquee__view">
        <div className="kit-marquee__track" style={{ animationDuration: `${seconds}s` }}>
          <div className="kit-marquee__copy">{children}</div>
          <div className="kit-marquee__copy" aria-hidden="true" inert>
            {children}
          </div>
        </div>
      </div>
      <IconButton
        className="kit-marquee__toggle"
        icon={paused ? 'play' : 'pause'}
        label={paused ? `Play ${label}` : `Pause ${label}`}
        variant="plain"
        onClick={() => setPaused(!paused)}
      />
    </section>
  );
}
