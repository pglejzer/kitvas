import { type HTMLAttributes, useEffect, useRef, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { countText, easeOut } from '../../shared/show/show.ts';

export type CountUpProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  value: number;
  format?: Intl.NumberFormatOptions;
  locale?: string;
  prefix?: string;
  suffix?: string;
  /** How long the run takes. */
  seconds?: number;
};

export function CountUp({
  value,
  format,
  locale = 'en-US',
  prefix = '',
  suffix = '',
  seconds = 1,
  className,
  ...rest
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useRef(false);
  const shown = useRef(value);
  const [running, setRunning] = useState<number | null>(null);

  // The first render, the server's and reduced motion show the last value; a run starts once the
  // number is in view, and again from where it stands when the value changes.
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shown.current = value;
      return;
    }
    let frame = 0;
    let observer: IntersectionObserver | undefined;
    const run = () => {
      const from = shown.current;
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / (seconds * 1000));
        shown.current = from + (value - from) * easeOut(progress);
        if (progress < 1) {
          setRunning(shown.current);
          frame = requestAnimationFrame(step);
        } else {
          shown.current = value;
          setRunning(null);
        }
      };
      frame = requestAnimationFrame(step);
    };
    if (seen.current) {
      run();
    } else {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) return;
        observer?.disconnect();
        seen.current = true;
        shown.current = 0;
        run();
      });
      observer.observe(element);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [value, seconds]);

  return (
    <span {...rest} ref={ref} className={cx('kit-countup', className)}>
      <span className={cx('kit-countup__last', running !== null && 'kit-countup__last--running')}>
        {countText(value, value, locale, format, prefix, suffix)}
      </span>
      {running === null ? null : (
        <span className="kit-countup__run" aria-hidden="true">
          {countText(running, value, locale, format, prefix, suffix)}
        </span>
      )}
    </span>
  );
}
