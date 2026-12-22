import type { ReactNode } from 'react';
import type { IconName } from '../Icon/icon-paths.ts';

export type TreeNode = {
  id: string;
  label: string;
  icon?: IconName;
  /** Quiet words or a mark at the end of the row; never a control. */
  note?: ReactNode;
  children?: TreeNode[];
  /** It can be reached and opened, not selected. */
  disabled?: boolean;
};

export type TreeRow = {
  node: TreeNode;
  /** 1 at the top. */
  level: number;
  /** Its place among its siblings, from 1, and how many they are. */
  place: number;
  count: number;
  /** `undefined` when it holds nothing. */
  open: boolean | undefined;
};

/** The rows a person sees, in order: every node whose ancestors are all open. */
export function visibleRows(nodes: TreeNode[], open: ReadonlySet<string>): TreeRow[] {
  const rows: TreeRow[] = [];
  const add = (siblings: TreeNode[], level: number): void => {
    for (const [index, node] of siblings.entries()) {
      const children = node.children ?? [];
      const isOpen = children.length > 0 ? open.has(node.id) : undefined;
      rows.push({ node, level, place: index + 1, count: siblings.length, open: isOpen });
      if (isOpen) add(children, level + 1);
    }
  };
  add(nodes, 1);
  return rows;
}

/**
 * What a key does on the row at `at`: the index of the row to go to, `'toggle'` to open or close
 * it, or `undefined` for nothing.
 */
export function moveInTree(
  rows: TreeRow[],
  at: number,
  key: string,
): number | 'toggle' | undefined {
  const row = rows[at];
  if (!row) return undefined;
  switch (key) {
    case 'ArrowDown':
      return Math.min(at + 1, rows.length - 1);
    case 'ArrowUp':
      return Math.max(at - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return rows.length - 1;
    case 'ArrowRight':
      if (row.open === undefined) return undefined;
      return row.open ? at + 1 : 'toggle';
    case 'ArrowLeft': {
      if (row.open) return 'toggle';
      const parent = rows.findLastIndex((other, index) => index < at && other.level < row.level);
      return parent < 0 ? undefined : parent;
    }
  }
  const letter = key.toLowerCase();
  const starts = (other: TreeRow) => other.node.label.toLowerCase().startsWith(letter);
  const next = rows.findIndex((other, index) => index > at && starts(other));
  const found = next < 0 ? rows.findIndex(starts) : next;
  return key.length > 1 || found < 0 ? undefined : found;
}
