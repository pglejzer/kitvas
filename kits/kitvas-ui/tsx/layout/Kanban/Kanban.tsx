import {
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Card } from '../Card/Card.tsx';
import { moveItem, placeOf, type Spot, sameSpot, spotByKey, spotOf } from './board.ts';
import { scrollAtEdges, spotUnder } from './drag.ts';

export { moveItem };

export type KanbanColumn = { id: string; label: string; note?: ReactNode };

export type KanbanItem = {
  id: string;
  /** The `id` of its column. */
  column: string;
  /** Names the card for assistive technology and in what is announced. */
  label: string;
  content: ReactNode;
};

/** What is announced about a card: its place from 1, and how many cards the column would have. */
type Say = (card: string, column: string, place: number, count: number) => string;

export type KanbanWords = {
  /** How a card is moved with the keyboard, read with each card. */
  hint: string;
  taken: Say;
  moved: Say;
  dropped: Say;
  givenUp: Say;
};

const WORDS: KanbanWords = {
  hint: 'Press Space to pick the card up, the arrow keys to move it, Space to drop it, Escape to give up.',
  taken: (card, column, place, count) => `Picked up ${card} in ${column}, ${place} of ${count}`,
  moved: (_card, column, place, count) => `Moved to ${column}, ${place} of ${count}`,
  dropped: (card, column, place, count) => `Dropped ${card} in ${column}, ${place} of ${count}`,
  givenUp: (card, column) => `${card} stays in ${column}`,
};

export type KanbanProps = Omit<ComponentPropsWithoutRef<'section'>, 'children'> & {
  /** Names the board for assistive technology. */
  label: string;
  columns: KanbanColumn[];
  /** Every card, in order. */
  items: KanbanItem[];
  /** The card landed in `column` before the item `before`, or at its end with `null`. */
  onMove: (id: string, column: string, before: string | null) => void;
  /** Shown in a column with no card. */
  empty?: ReactNode;
  words?: Partial<KanbanWords>;
};

/** A pointer on a card. It turns into a drag once `lifted`. */
type Press = {
  item: KanbanItem;
  card: HTMLElement;
  pointer: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  lifted: boolean;
  /** Runs while a finger rests on the card. */
  timer: number | undefined;
};

/** A card on its way, by the pointer or by the keys, and where it would land. */
type Carry = { item: KanbanItem; spot: Spot; pointer: boolean };

/** How long a finger rests before it lifts a card, and how far a pointer moves before it does (px). */
const HOLD = 250;
const SLOP = 6;

/**
 * Work in columns that a person moves along. The caller holds the items and changes them in
 * `onMove`, most simply with `moveItem`. While a card is on its way it stays where it was and a
 * line shows where it lands.
 */
export function Kanban({
  label,
  columns,
  items,
  onMove,
  empty,
  words,
  className,
  ...rest
}: KanbanProps) {
  const [carry, setCarry] = useState<Carry>();
  const [said, setSaid] = useState('');
  const root = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLLIElement>(null);
  const press = useRef<Press>(undefined);
  // The card just dropped, and whether a drag still has the click of its press to come.
  const dropped = useRef<string>(undefined);
  const swallow = useRef(false);
  const baseId = useId();
  const text = { ...WORDS, ...words };
  const dragged = carry?.pointer ? carry.item.id : undefined;

  const say = (word: Say, item: KanbanItem, spot: Spot) => {
    const column = columns.find((one) => one.id === spot.column)?.label ?? '';
    const { place, count } = placeOf(items, item.id, spot);
    setSaid(word(item.label, column, place, count));
  };

  const drop = (item: KanbanItem, spot: Spot) => {
    setCarry(undefined);
    say(text.dropped, item, spot);
    if (sameSpot(spot, spotOf(items, item))) return;
    dropped.current = item.id;
    onMove(item.id, spot.column, spot.before);
  };

  // A card that changed its column is a new element, so after a drop it gets the focus again.
  useLayoutEffect(() => {
    const id = dropped.current;
    if (id === undefined) return;
    dropped.current = undefined;
    for (const card of root.current?.querySelectorAll<HTMLElement>('[data-card]') ?? []) {
      if (card.dataset.card === id) card.focus();
    }
  });

  // The keys move the line out of view, so it is brought back.
  useLayoutEffect(() => {
    if (carry && !carry.pointer) {
      line.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [carry]);

  // A finger that has lifted a card no longer scrolls the page. React listens passively, which
  // could not stop it.
  useEffect(() => {
    const board = root.current;
    const hold = (event: TouchEvent) => {
      if (press.current?.lifted) event.preventDefault();
    };
    board?.addEventListener('touchmove', hold, { passive: false });
    return () => {
      board?.removeEventListener('touchmove', hold);
      window.clearTimeout(press.current?.timer);
    };
  }, []);

  // While a card is dragged, each frame puts the copy under the pointer, scrolls at an edge and
  // finds the spot again.
  useLayoutEffect(() => {
    const board = root.current;
    const box = copy.current;
    const start = press.current;
    if (dragged === undefined || !board || !box || !start) return;
    const from = start.card.getBoundingClientRect();
    box.style.width = `${from.width}px`;
    box.showPopover();
    let frame = 0;
    const tick = () => {
      const left = from.left + start.x - start.startX;
      const top = from.top + start.y - start.startY;
      box.style.transform = `translate(${left}px, ${top}px)`;
      scrollAtEdges(board, start.x, start.y);
      const spot = spotUnder(board, dragged, start.x, start.y);
      if (spot) setCarry((now) => (now && !sameSpot(now.spot, spot) ? { ...now, spot } : now));
      frame = window.requestAnimationFrame(tick);
    };
    tick();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      press.current = undefined;
      setCarry(undefined);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
      if (box.matches(':popover-open')) box.hidePopover();
    };
  }, [dragged]);

  const lift = (start: Press) => {
    start.lifted = true;
    start.card.setPointerCapture(start.pointer);
    swallow.current = true;
    setCarry({ item: start.item, spot: spotOf(items, start.item), pointer: true });
  };

  const letGo = () => {
    window.clearTimeout(press.current?.timer);
    press.current = undefined;
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, item: KanbanItem) => {
    const { target, currentTarget: card, clientX: x, clientY: y } = event;
    if (event.button !== 0 || !event.isPrimary || carry) return;
    // A field in a card keeps its own drag, and a list a card opened is not the card.
    if (target instanceof Element && target.closest('input, textarea, select, [popover]')) return;
    const start: Press = {
      item,
      card,
      pointer: event.pointerId,
      startX: x,
      startY: y,
      x,
      y,
      lifted: false,
      timer: undefined,
    };
    if (event.pointerType !== 'mouse') start.timer = window.setTimeout(() => lift(start), HOLD);
    press.current = start;
  };

  const onPointerMove = (event: PointerEvent) => {
    const start = press.current;
    if (!start) return;
    start.x = event.clientX;
    start.y = event.clientY;
    if (start.lifted) return;
    const far = Math.hypot(start.x - start.startX, start.y - start.startY) > SLOP;
    // The button came up outside the board, or the finger scrolls.
    if (event.buttons === 0 || (far && start.timer !== undefined)) letGo();
    else if (far) lift(start);
  };

  const onPointerUp = (event: PointerEvent) => {
    const start = press.current;
    letGo();
    // The click of this press comes before the timer.
    window.setTimeout(() => {
      swallow.current = false;
    });
    if (!start?.lifted || !root.current) return;
    const spot = spotUnder(root.current, start.item.id, event.clientX, event.clientY);
    if (spot) drop(start.item, spot);
  };

  const onPointerCancel = () => {
    letGo();
    swallow.current = false;
    setCarry((now) => (now?.pointer ? undefined : now));
  };

  const giveUp = (item: KanbanItem) => {
    setCarry(undefined);
    say(text.givenUp, item, spotOf(items, item));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, item: KanbanItem) => {
    // A key in something inside the card is that thing's.
    if (event.target !== event.currentTarget || carry?.pointer) return;
    if (event.key === ' ') {
      event.preventDefault();
      if (event.repeat) return;
      if (carry) {
        drop(item, carry.spot);
        return;
      }
      const spot = spotOf(items, item);
      setCarry({ item, spot, pointer: false });
      say(text.taken, item, spot);
      return;
    }
    if (!carry) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      giveUp(item);
      return;
    }
    const ids = columns.map((column) => column.id);
    const spot = spotByKey(items, ids, item.id, carry.spot, event.key);
    if (!spot) return;
    event.preventDefault();
    setCarry({ ...carry, spot });
    say(text.moved, item, spot);
  };

  const gap = <li key="line" ref={line} className="kit-kanban__line" aria-hidden="true" />;

  return (
    <section
      {...rest}
      ref={root}
      aria-label={label}
      className={cx('kit-kanban', carry && 'kit-kanban--carrying', className)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onDragStart={(event) => event.preventDefault()}
      onContextMenu={(event) => {
        // The long press that lifts a card does not also open the browser's menu.
        if (press.current?.lifted) event.preventDefault();
      }}
      onClickCapture={(event) => {
        if (!swallow.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {columns.map((column) => {
        const own = items.filter((item) => item.column === column.id);
        const here = carry?.spot.column === column.id ? carry.spot : undefined;
        const headId = `${baseId}-${column.id}`;
        return (
          <div key={column.id} data-column={column.id} className="kit-kanban__column">
            <div className="kit-kanban__head">
              <span id={headId} className="kit-kanban__name">
                {column.label}
              </span>
              {column.note !== undefined ? (
                <span className="kit-kanban__note">{column.note}</span>
              ) : null}
            </div>
            <ul className="kit-kanban__list" aria-labelledby={headId}>
              {own.flatMap((item) => [
                here?.before === item.id ? gap : null,
                <li key={item.id}>
                  <div
                    role="group"
                    tabIndex={0}
                    data-card={item.id}
                    aria-label={item.label}
                    aria-describedby={`${baseId}-hint`}
                    className={cx(
                      'kit-kanban__card',
                      carry?.item.id === item.id &&
                        (carry.pointer ? 'kit-kanban__card--away' : 'kit-kanban__card--taken'),
                    )}
                    onPointerDown={(event) => onPointerDown(event, item)}
                    onKeyDown={(event) => onKeyDown(event, item)}
                    onBlur={(event) => {
                      const left = event.target === event.currentTarget;
                      if (left && carry && !carry.pointer) giveUp(item);
                    }}
                  >
                    <Card>{item.content}</Card>
                  </div>
                </li>,
              ])}
              {own.length === 0 && empty !== undefined ? (
                <li className="kit-kanban__empty">{empty}</li>
              ) : null}
              {here?.before === null ? gap : null}
            </ul>
          </div>
        );
      })}
      <span id={`${baseId}-hint`} hidden>
        {text.hint}
      </span>
      <span role="status" className="kit-visually-hidden">
        {said}
      </span>
      {carry?.pointer ? (
        <div ref={copy} popover="manual" aria-hidden="true" inert className="kit-kanban__copy">
          <Card>{carry.item.content}</Card>
        </div>
      ) : null}
    </section>
  );
}
