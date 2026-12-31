import { type ReactNode, useId, useRef, useState } from 'react';
import { Icon } from '../../display/Icon/Icon.tsx';
import { cx } from '../../shared/cx/cx.ts';
import { useDismiss, useFloating } from '../../shared/dismiss/dismiss.ts';
import { type MenuItem, MenuList } from '../../shared/menu-list/MenuList.tsx';

export type NavMoreProps = {
  label: string;
  /** The places under this one. */
  places: MenuItem[];
  /** The place's own link; without it the button holds the content. */
  link?: ReactNode;
  content: ReactNode;
  className: string;
  current: boolean;
  onChange?: ((id: string) => void) | undefined;
};

/** A place of a row with places under it: its button and the floating list it opens. */
export function NavMore({
  label,
  places,
  link,
  content,
  className,
  current,
  onChange,
}: NavMoreProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLLIElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();
  useFloating(open, root, list, 'start');

  useDismiss(open, root, (reason) => {
    setOpen(false);
    if (reason === 'escape') trigger.current?.focus();
  });

  return (
    <li ref={root} className="kit-nav__parent">
      {link}
      <button
        ref={trigger}
        type="button"
        className={cx(className, link !== undefined && 'kit-nav__more')}
        aria-label={link !== undefined ? label : undefined}
        aria-current={link === undefined && current ? 'true' : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {link === undefined ? content : null}
        <Icon name="chevron-down" />
      </button>
      {open ? (
        <MenuList
          id={listId}
          label={label}
          items={places}
          list={list}
          onLeave={() => setOpen(false)}
          onChoose={(id) => {
            setOpen(false);
            trigger.current?.focus();
            onChange?.(id);
          }}
        />
      ) : null}
    </li>
  );
}
