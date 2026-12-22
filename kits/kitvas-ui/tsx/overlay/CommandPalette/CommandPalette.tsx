import {
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IconButton } from '../../action/IconButton/IconButton.tsx';
import { Icon } from '../../display/Icon/Icon.tsx';
import type { IconName } from '../../display/Icon/icon-paths.ts';
import { cx } from '../../shared/cx/cx.ts';
import { isHotkey, marksOf, rankGroups } from '../../shared/guide/guide.ts';
import { Kbd } from '../../typography/Kbd/Kbd.tsx';

export type CommandItem = {
  id: string;
  label: string;
  icon?: IconName;
  /** A short muted line after the label, such as where the command leads. */
  hint?: string;
  /** The keys of the command's own shortcut, one per key cap. */
  keys?: string[];
  /** More words the item is found by, not shown. */
  words?: string;
};

export type CommandGroup = { label: string; items: CommandItem[] };

export type CommandPaletteProps = Omit<
  ComponentPropsWithoutRef<'dialog'>,
  'open' | 'onClose' | 'onSelect' | 'children'
> & {
  open: boolean;
  /** Called when the person closes the palette (Esc, a press outside, the close button) or picks an item. */
  onClose: () => void;
  /** Names the palette. */
  label: string;
  placeholder?: string;
  groups: CommandGroup[];
  /** Called with the `id` of the picked item; the palette then closes. */
  onSelect: (id: string) => void;
  emptyText?: string;
  closeLabel?: string;
  /** Keys that open it, such as `mod+k` (Cmd on a Mac, Ctrl elsewhere). Needs `onOpen`. */
  hotkey?: string;
  onOpen?: () => void;
};

const typing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export function CommandPalette({
  open,
  onClose,
  label,
  placeholder,
  groups,
  onSelect,
  emptyText = 'No matches',
  closeLabel = 'Close',
  hotkey,
  onOpen,
  className,
  ...rest
}: CommandPaletteProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const id = useId();
  const listId = `${id}-list`;
  const ranked = useMemo(() => rankGroups(groups, query), [groups, query]);
  const flat = ranked.flatMap((group) => group.entries);
  const activeId = flat[active] ? `${id}-option-${active}` : undefined;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (!open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  useEffect(() => {
    if (!hotkey || !onOpen || open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      const mac = /Mac|iPhone|iPad/.test(navigator.platform);
      if (!isHotkey(hotkey, event, mac)) return;
      if (!hotkey.toLowerCase().includes('mod+') && typing(event.target)) return;
      event.preventDefault();
      onOpen();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hotkey, onOpen, open]);

  const pick = (index: number) => {
    const entry = flat[index];
    if (!entry) return;
    onSelect(entry.item.id);
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const last = Math.max(0, flat.length - 1);
    if (event.key === 'ArrowDown') setActive(active >= last ? 0 : active + 1);
    else if (event.key === 'ArrowUp') setActive(active <= 0 ? last : active - 1);
    else if (event.key === 'Home') setActive(0);
    else if (event.key === 'End') setActive(last);
    else if (event.key === 'Enter') pick(active);
    else return;
    event.preventDefault();
  };

  let index = 0;
  return (
    <dialog
      {...rest}
      ref={dialog}
      className={cx('kit-dialog', 'kit-palette', className)}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="kit-palette__field">
        <Icon name="search" className="kit-palette__icon" />
        <input
          type="text"
          role="combobox"
          autoComplete="off"
          aria-label={label}
          aria-expanded
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          placeholder={placeholder}
          value={query}
          className="kit-palette__input"
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <IconButton
          icon="close"
          label={closeLabel}
          size="touch"
          className="kit-palette__close"
          onClick={onClose}
        />
      </div>
      {/* A press on an item must not take the focus from the field. */}
      <div
        id={listId}
        role="listbox"
        aria-label={label}
        className="kit-palette__list"
        onMouseDown={(event) => event.preventDefault()}
      >
        {ranked.map((group) => (
          <div
            key={group.label}
            role="group"
            aria-label={group.label}
            className="kit-palette__group"
          >
            <p aria-hidden className="kit-palette__group-label">
              {group.label}
            </p>
            {group.entries.map(({ item, at }) => {
              const position = index;
              index += 1;
              return (
                <div
                  key={item.id}
                  id={`${id}-option-${position}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={position === active}
                  className={cx(
                    'kit-palette__option',
                    position === active && 'kit-palette__option--active',
                  )}
                  onMouseMove={() => setActive(position)}
                  onClick={() => pick(position)}
                >
                  {item.icon ? <Icon name={item.icon} /> : null}
                  <span className="kit-palette__text">
                    {marksOf(item.label, at).map((run) => (
                      <span key={run.start} className={run.hit ? 'kit-palette__hit' : undefined}>
                        {run.text}
                      </span>
                    ))}
                  </span>
                  {item.hint ? <span className="kit-palette__hint">{item.hint}</span> : null}
                  {item.keys?.length ? (
                    <span className="kit-palette__keys">
                      {item.keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p role="status" className={flat.length > 0 ? 'kit-visually-hidden' : 'kit-palette__empty'}>
        {flat.length === 0 ? emptyText : ''}
      </p>
    </dialog>
  );
}
