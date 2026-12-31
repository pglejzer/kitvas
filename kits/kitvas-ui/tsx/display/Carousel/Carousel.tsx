import {
  Children,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { reducedMotion } from '../../shared/motion/motion.ts';
import { withVars } from '../../shared/style/style.ts';

export type CarouselProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
  /** One child per item. */
  children: ReactNode;
  /** What the row shows, e.g. "New arrivals": names the region. */
  label: string;
  /** What stands over the row, such as its Heading. */
  head?: ReactNode;
  /** About 144, 224, 288 or 360 px. */
  itemWidth?: 'sm' | 'md' | 'lg' | 'xl';
  /** From 1280 px this many whole items fill the row, with the edge of the next one. */
  columns?: 3 | 4 | 5 | 6 | undefined;
  previousLabel?: string;
  nextLabel?: string;
};

export function Carousel({
  children,
  label,
  head,
  itemWidth = 'md',
  columns,
  previousLabel = 'Previous',
  nextLabel = 'Next',
  className,
  style,
  ...rest
}: CarouselProps) {
  const track = useRef<HTMLUListElement>(null);
  const previous = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  // The arrow that takes the focus once the focused one is gone.
  const heir = useRef<RefObject<HTMLButtonElement | null> | null>(null);
  const [behind, setBehind] = useState(false);
  const [ahead, setAhead] = useState(false);

  // Whether there is more to see each way; 1 px covers the rounding of a scroll position.
  const measure = () => {
    const element = track.current;
    if (!element) return;
    const back = element.scrollLeft > 1;
    const on = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
    if (!back && document.activeElement === previous.current) heir.current = next;
    if (!on && document.activeElement === next.current) heir.current = previous;
    setBehind(back);
    setAhead(on);
  };

  // Observed anew after each render, which also measures a changed number of items.
  useEffect(() => {
    if (!track.current) return;
    const resized = new ResizeObserver(measure);
    resized.observe(track.current);
    return () => resized.disconnect();
  });

  useLayoutEffect(() => {
    heir.current?.current?.focus();
    heir.current = null;
  });

  // By as many whole items as fit in view.
  const move = (way: 1 | -1) => {
    const element = track.current;
    const [first, second] = element?.children ?? [];
    if (!element || !(first instanceof HTMLElement && second instanceof HTMLElement)) return;
    // Fractional, as a column's width is; 1 px covers the rounding of the track's.
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    element.scrollBy({
      left: way * Math.max(1, Math.floor((element.clientWidth + 1) / step)) * step,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    });
  };

  return (
    <section
      {...rest}
      aria-label={label}
      className={cx(
        'kit-carousel',
        `kit-carousel--${itemWidth}`,
        columns && 'kit-carousel--columns',
        className,
      )}
      style={columns ? withVars(style, { '--_columns': columns }) : style}
    >
      {head || behind || ahead ? (
        <div className="kit-carousel__line">
          {head ? <div className="kit-carousel__head">{head}</div> : null}
          {behind ? (
            <IconButton
              ref={previous}
              icon="chevron-left"
              label={previousLabel}
              size="md"
              variant="outline"
              className="kit-carousel__arrow kit-carousel__arrow--previous"
              onClick={() => move(-1)}
            />
          ) : null}
          {ahead ? (
            <IconButton
              ref={next}
              icon="chevron-right"
              label={nextLabel}
              size="md"
              variant="outline"
              className="kit-carousel__arrow kit-carousel__arrow--next"
              onClick={() => move(1)}
            />
          ) : null}
        </div>
      ) : null}
      {/* The keyboard scrolls it while there is more: under 768 px there are no arrows. */}
      <ul
        className="kit-carousel__track"
        ref={track}
        onScroll={measure}
        tabIndex={behind || ahead ? 0 : undefined}
      >
        {Children.map(children, (child) => (
          <li className="kit-carousel__item">{child}</li>
        ))}
      </ul>
    </section>
  );
}
