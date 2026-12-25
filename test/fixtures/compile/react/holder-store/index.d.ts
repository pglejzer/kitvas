import type * as React from 'react';

export interface Item {
  title?: string;
  body?: React.ReactNode;
  onClose?: () => void;
}

/** What a holder reads its items from. */
export interface Store {
  readonly count: number;
  add(item: Item): string;
  replace(item: { id: string; title?: string }): void;
  remove(id: string): void;
  move(from: string, to: string): void;
  clear(): void;
  /** Draws an item where it is called, and holds none. */
  draw(item: Item): React.ReactElement;
  subscribe(listener: () => void): () => void;
}

export declare function makeStore(options?: { limit?: number }): Store;

/** Draws one element for each item its store holds. */
export declare function Holder(props: {
  store: Store;
  children: (item: Item) => React.ReactElement;
}): React.ReactElement;

/** Its store may be left out: no example writes one. */
export declare function Shelf(props: { store?: Store }): React.ReactElement;
