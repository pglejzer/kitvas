import { type ComponentPropsWithoutRef, type KeyboardEvent, useState } from 'react';
import { cx } from '../../shared/cx/cx.ts';
import { Icon } from '../Icon/Icon.tsx';
import { moveInTree, type TreeNode, visibleRows } from './tree.ts';

export type { TreeNode };

export type TreeProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onSelect'> & {
  /** Names the tree for assistive technology. */
  label: string;
  nodes: TreeNode[];
  /** The ids of the open nodes. */
  open?: string[] | undefined;
  defaultOpen?: string[];
  onOpenChange?: ((open: string[]) => void) | undefined;
  /** The id of the selected node. */
  selected?: string | undefined;
  defaultSelected?: string | undefined;
  onSelect?: ((id: string) => void) | undefined;
  /** The row height: 28 px, or with `touch` 36 px, and 44 px up to 768 px wide. */
  size?: 'sm' | 'touch';
};

/**
 * Things inside things, drawn as one flat list of the rows that show. One Tab stop: the arrow keys,
 * Home, End and a typed letter move the focus, Right and Left open and close, Enter or Space selects.
 */
export function Tree({
  label,
  nodes,
  open,
  defaultOpen = [],
  onOpenChange,
  selected,
  defaultSelected,
  onSelect,
  size = 'sm',
  className,
  ...rest
}: TreeProps) {
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const [innerSelected, setInnerSelected] = useState(defaultSelected);
  const [active, setActive] = useState<string>();
  const opened = open ?? innerOpen;
  const chosen = selected ?? innerSelected;
  const rows = visibleRows(nodes, new Set(opened));
  const at = (id: string | undefined) => rows.find((row) => row.node.id === id);
  const stop = at(active) ?? at(chosen) ?? rows[0];

  const toggle = (id: string) => {
    const next = opened.includes(id) ? opened.filter((other) => other !== id) : [...opened, id];
    setInnerOpen(next);
    onOpenChange?.(next);
  };

  const select = (node: TreeNode) => {
    if (node.disabled) return;
    setInnerSelected(node.id);
    onSelect?.(node.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number, node: TreeNode) => {
    // A shortcut of the browser is not a typed letter.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(node);
      return;
    }
    const move = moveInTree(rows, index, event.key);
    if (move === undefined) return;
    event.preventDefault();
    if (move === 'toggle') {
      toggle(node.id);
      return;
    }
    // The rows are the tree's only children, in this order.
    const row = event.currentTarget.parentElement?.children[move];
    if (row instanceof HTMLElement) row.focus();
  };

  return (
    <div {...rest} role="tree" aria-label={label} className={cx('kit-tree', className)}>
      {rows.map(({ node, level, place, count, open: isOpen }, index) => (
        <div
          key={node.id}
          role="treeitem"
          tabIndex={node.id === stop?.node.id ? 0 : -1}
          aria-level={level}
          aria-posinset={place}
          aria-setsize={count}
          aria-expanded={isOpen}
          aria-selected={node.id === chosen}
          aria-disabled={node.disabled ? true : undefined}
          className={cx('kit-tree__row', size === 'touch' && 'kit-tree__row--touch')}
          onFocus={() => setActive(node.id)}
          onKeyDown={(event) => onKeyDown(event, index, node)}
          onClick={(event) => {
            const onToggle =
              event.target instanceof Element && event.target.closest('.kit-tree__toggle');
            if (onToggle && isOpen !== undefined) toggle(node.id);
            else select(node);
          }}
        >
          {Array.from({ length: level - 1 }, (_, depth) => depth).map((depth) => (
            <span key={depth} className="kit-tree__guide" />
          ))}
          <span className="kit-tree__toggle">
            {isOpen === undefined ? null : <Icon name="chevron-right" />}
          </span>
          {node.icon ? <Icon name={node.icon} className="kit-tree__icon" /> : null}
          <span className="kit-tree__label">{node.label}</span>
          {node.note !== undefined ? <span className="kit-tree__note">{node.note}</span> : null}
        </div>
      ))}
    </div>
  );
}
