import {
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
  useState,
} from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';
import { MenuList } from '../../shared/menu-list/MenuList.tsx';
import type { MenuProps } from '../Menu/Menu.tsx';

export type ContextMenuProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onSelect'> &
  Pick<MenuProps, 'items' | 'onSelect'> & {
    /** Names the list for assistive technology. */
    label: string;
    /** The area the actions belong to. */
    children: ReactNode;
  };

/** How long a finger rests before the menu opens, and how far it may move meanwhile (px). */
const HOLD = 500;
const SLOP = 10;

/** Where the menu opens, inside the area. */
type Place = { left: number; top: number; width: number; height: number };

/**
 * The actions of a thing, opened at the pointer by the right button or a long press, and at the
 * focused element by the Menu key or Shift and F10. The list is the one of `Menu`.
 */
export function ContextMenu({
  label,
  items,
  onSelect,
  children,
  className,
  ...rest
}: ContextMenuProps) {
  const [at, setAt] = useState<Place>();
  const root = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const from = useRef<Element>(null);
  const press = useRef<{ timer: number; x: number; y: number }>(undefined);
  const held = useRef(false);
  const open = at !== undefined;
  useFloating(open, anchor, list, 'start');

  const close = () => {
    setAt(undefined);
    if (from.current instanceof HTMLElement) from.current.focus();
  };

  // A press in the area itself closes the menu too: only the list is inside.
  useDismiss(open, list, (reason) => {
    if (reason === 'escape') close();
    else setAt(undefined);
  });

  const openAt = (left: number, top: number, width = 0, height = 0) => {
    const area = root.current?.getBoundingClientRect();
    // The browser's own event may follow a key or a long press that has opened the menu.
    if (!area || list.current) return;
    from.current = document.activeElement;
    setAt({ left: left - area.left, top: top - area.top, width, height });
  };

  const onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    openAt(event.clientX, event.clientY);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    if (!(event.target instanceof Element)) return;
    const box = event.target.getBoundingClientRect();
    openAt(box.left, box.top, box.width, box.height);
  };

  const release = () => window.clearTimeout(press.current?.timer);

  const onPointerDown = (event: PointerEvent) => {
    release();
    held.current = false;
    if (event.pointerType === 'mouse' || list.current) return;
    const { clientX: x, clientY: y } = event;
    const timer = window.setTimeout(() => {
      held.current = true;
      openAt(x, y);
    }, HOLD);
    press.current = { timer, x, y };
  };

  const onPointerMove = (event: PointerEvent) => {
    const start = press.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP) release();
  };

  return (
    <div
      {...rest}
      ref={root}
      className={cx('kit-context', 'kit-menu--touch', className)}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onTouchEnd={(event) => {
        // The finger that opened the menu does not also press what is under it.
        if (held.current) event.preventDefault();
      }}
    >
      {children}
      {open ? (
        <>
          <span ref={anchor} className="kit-context__at" style={at} />
          <MenuList
            label={label}
            items={items}
            list={list}
            onLeave={() => setAt(undefined)}
            onChoose={(id) => {
              close();
              onSelect?.(id);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
