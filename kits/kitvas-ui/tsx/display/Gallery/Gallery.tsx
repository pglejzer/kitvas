import {
  Children,
  type FocusEvent,
  type HTMLAttributes,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { reducedMotion } from '../../shared/motion/motion.ts';
import { withVars } from '../../shared/style/style.ts';

export type GalleryProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
  /** One child per slide. */
  children: ReactNode;
  /** What the gallery shows, e.g. "Screens": names the region and the play button. */
  label: string;
  /** Seconds each slide stays before the next one comes. */
  seconds?: number;
  /** The neighbours show at the sides; without it one whole slide fills the track. */
  peek?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  playLabel?: string;
  pauseLabel?: string;
  /** The name of a slide's dot. */
  slideLabel?: (number: number, count: number) => string;
  /** The name of a slide: where it stands among them. */
  positionLabel?: (number: number, count: number) => string;
};

export function Gallery({
  children,
  label,
  seconds = 5,
  peek = true,
  previousLabel = 'Previous slide',
  nextLabel = 'Next slide',
  playLabel = `Play ${label}`,
  pauseLabel = `Pause ${label}`,
  slideLabel = (number) => `Show slide ${number}`,
  positionLabel = (number, count) => `${number} of ${count}`,
  className,
  style,
  ...rest
}: GalleryProps) {
  const count = Children.count(children);
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const running = playing && !held;

  const show = (index: number) => {
    const slide = track.current?.children[index];
    if (!track.current || !(slide instanceof HTMLElement)) return;
    track.current.scrollTo({
      left: slide.offsetLeft - (track.current.clientWidth - slide.offsetWidth) / 2,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    });
  };

  // The slide whose middle is nearest the track's middle is the current one.
  const follow = () => {
    const element = track.current;
    if (!element) return;
    const middle = element.scrollLeft + element.clientWidth / 2;
    let nearest = 0;
    let gap = Number.POSITIVE_INFINITY;
    Array.from(element.children).forEach((slide, index) => {
      if (!(slide instanceof HTMLElement)) return;
      const away = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - middle);
      if (away < gap) {
        gap = away;
        nearest = index;
      }
    });
    setCurrent(nearest);
  };

  useEffect(() => {
    if (reducedMotion()) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!running || count < 2) return;
    const timer = setTimeout(() => show((current + 1) % count), seconds * 1000);
    return () => clearTimeout(timer);
  });

  const leave = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
  };
  const numbers = Array.from({ length: count }, (_, index) => index + 1);

  return (
    <section
      {...rest}
      aria-label={label}
      aria-roledescription="carousel"
      className={cx(
        'kit-gallery',
        !peek && 'kit-gallery--full',
        running && 'kit-gallery--running',
        className,
      )}
      style={withVars(style, { '--_seconds': `${seconds}s` })}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={leave}
    >
      <ul className="kit-gallery__track" ref={track} onScroll={follow}>
        {Children.map(children, (child, index) => (
          <li
            className="kit-gallery__slide"
            aria-roledescription="slide"
            aria-label={positionLabel(index + 1, count)}
          >
            {child}
          </li>
        ))}
      </ul>
      <div className="kit-gallery__controls">
        <IconButton
          icon="chevron-left"
          label={previousLabel}
          onClick={() => show((current + count - 1) % count)}
        />
        <div className="kit-gallery__dots">
          {numbers.map((number) => (
            <button
              key={number}
              type="button"
              className="kit-gallery__dot"
              aria-label={slideLabel(number, count)}
              aria-current={number - 1 === current ? 'true' : undefined}
              onClick={() => show(number - 1)}
            >
              <span className="kit-gallery__pip">
                <span className="kit-gallery__fill" />
              </span>
            </button>
          ))}
        </div>
        <IconButton
          icon="chevron-right"
          label={nextLabel}
          onClick={() => show((current + 1) % count)}
        />
        <IconButton
          icon={playing ? 'pause' : 'play'}
          label={playing ? pauseLabel : playLabel}
          onClick={() => setPlaying(!playing)}
        />
      </div>
    </section>
  );
}
