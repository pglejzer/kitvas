import {
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '../../action/Button/Button.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { stepAt } from '../../shared/guide/guide.ts';
import { placeFloating } from '../../shared/place/place.ts';
import { withVars } from '../../shared/style/style.ts';

export type TourStep = {
  /** A CSS selector of the element the step is about; a step whose element is missing is passed over. */
  target: string;
  title: string;
  text: ReactNode;
};

export type TourProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'title'> & {
  open: boolean;
  /** Called with `true` when the person reaches the end and `false` when they skip. Set `open` to false here. */
  onClose: (finished: boolean) => void;
  steps: TourStep[];
  /** The index of the step shown. */
  current?: number;
  onChange?: (current: number) => void;
  nextLabel?: string;
  backLabel?: string;
  doneLabel?: string;
  skipLabel?: string;
  countLabel?: (at: number, of: number) => string;
};

type Rect = { left: number; top: number; right: number; bottom: number };

const exists = (selector: string): boolean => document.querySelector(selector) !== null;

export function Tour({
  open,
  onClose,
  steps,
  current,
  onChange,
  nextLabel = 'Next',
  backLabel = 'Back',
  doneLabel = 'Done',
  skipLabel = 'Skip',
  countLabel = (at, of) => `${at} of ${of}`,
  className,
  ...rest
}: TourProps) {
  const [inner, setInner] = useState(0);
  const at = current ?? inner;
  const [found, setFound] = useState<boolean[]>([]);
  const [rect, setRect] = useState<Rect | null>(null);
  const [glide, setGlide] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const step = steps[at];
  const ready = rect !== null;
  const before = stepAt(found, at - 1, -1);
  const after = stepAt(found, at + 1, 1);
  const shown = found.flatMap((there, index) => (there ? [index] : []));

  const go = (index: number) => {
    setInner(index);
    onChange?.(index);
  };

  useLayoutEffect(() => {
    if (open) root.current?.showPopover();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement;
    return () => {
      if (back instanceof HTMLElement) back.focus();
    };
  }, [open]);

  useEffect(() => {
    if (open) setFound(steps.map((each) => exists(each.target)));
    else setRect(null);
  }, [open, steps]);

  useEffect(() => {
    if (!open || found.length !== steps.length || found[at]) return;
    const next = stepAt(found, at, 1);
    if (next < 0) onClose(false);
    else go(next);
  });

  useEffect(() => {
    if (!open || !found[at] || !step) return;
    const target = document.querySelector(step.target);
    if (!target) return;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const measure = () => {
      const box = target.getBoundingClientRect();
      setRect({ left: box.left, top: box.top, right: box.right, bottom: box.bottom });
    };
    measure();
    setGlide(true);
    const settled = window.setTimeout(() => setGlide(false), 300);
    const resized = new ResizeObserver(measure);
    resized.observe(target);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(settled);
      resized.disconnect();
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [open, found, at, step]);

  useLayoutEffect(() => {
    const box = panel.current;
    if (!rect || !box) return;
    const placed = placeFloating({
      // The spot reaches 4 px past its target and `placeFloating` adds 4: these 8 are the air.
      anchor: { ...rect, top: rect.top - 8, bottom: rect.bottom + 8 },
      panel: { width: box.offsetWidth, height: box.scrollHeight },
      view: {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      },
      align: 'start',
    });
    box.style.left = `${placed.left}px`;
    box.style.top = `${placed.top}px`;
    box.style.maxHeight = `${placed.maxHeight}px`;
  }, [rect]);

  // Every step takes the focus anew.
  useEffect(() => {
    if (open && ready && at >= 0) panel.current?.focus({ preventScroll: true });
  }, [open, ready, at]);

  if (!open || !step) return null;

  const next = () => (after < 0 ? onClose(true) : go(after));
  const back = () => {
    if (before >= 0) go(before);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose(false);
    else if (event.key === 'ArrowRight') next();
    else if (event.key === 'ArrowLeft') back();
    else if (event.key === 'Tab') {
      const items = Array.from(
        panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [],
      );
      const first = items[0];
      const last = items[items.length - 1];
      const here = document.activeElement;
      if (event.shiftKey && (here === first || here === panel.current)) last?.focus();
      else if (!event.shiftKey && here === last) first?.focus();
      else return;
    } else return;
    event.preventDefault();
  };

  return (
    <div
      {...rest}
      ref={root}
      popover="manual"
      className={cx('kit-tour', className)}
      onKeyDown={onKeyDown}
    >
      {/* The page under it takes no press, and a press must not take the focus from the panel. */}
      <div className="kit-tour__shield" onMouseDown={(event) => event.preventDefault()} />
      {rect ? (
        <>
          <div
            aria-hidden
            className={cx('kit-tour__spot', glide && 'kit-tour__spot--glide')}
            style={withVars(undefined, {
              '--_x': `${rect.left}px`,
              '--_y': `${rect.top}px`,
              '--_w': `${rect.right - rect.left}px`,
              '--_h': `${rect.bottom - rect.top}px`,
            })}
          />
          <div
            ref={panel}
            role="dialog"
            tabIndex={-1}
            aria-labelledby={titleId}
            className="kit-tour__panel"
          >
            <p className="kit-tour__count">{countLabel(shown.indexOf(at) + 1, shown.length)}</p>
            <h2 id={titleId} className="kit-tour__title">
              {step.title}
            </h2>
            <div className="kit-tour__text">{step.text}</div>
            <div className="kit-tour__actions">
              <Button variant="plain" size="touch" onClick={() => onClose(false)}>
                {skipLabel}
              </Button>
              <Button variant="outline" size="touch" disabled={before < 0} onClick={back}>
                {backLabel}
              </Button>
              <Button tone="accent" size="touch" onClick={next}>
                {after < 0 ? doneLabel : nextLabel}
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
