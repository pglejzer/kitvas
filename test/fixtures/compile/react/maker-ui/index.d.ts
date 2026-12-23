import type * as React from 'react';

/** A set of items a box draws: a class, whose instances only the package makes. */
export declare class Bag<T> {
  readonly size: number;
  at(index: number): T | undefined;
}

/** Makes a bag of the items it is given. */
export declare function makeBag<T>(options: { items: Iterable<T> }): Bag<T>;

export declare function Box(props: {
  bag: Bag<string>;
  children?: React.ReactNode;
}): React.ReactElement;

/** A handle: an alias with a default type argument. */
export type Handle<T = string> = { readonly name: string; read(): T };

export declare function makeHandle(options: { name: string }): Handle<number>;

export declare function Panel(props: { handle: Handle<boolean> }): React.ReactElement;

/** A grove of paths: an interface no array is. */
export interface Grove {
  readonly paths: readonly string[];
  find(path: string): string | undefined;
}

/** Makes a grove from an array: its first parameter is no object of params. */
export declare function makePaths(paths: string[]): Grove;

export declare function Orchard(props: { grove: Grove }): React.ReactElement;

export declare class Label {
  readonly text: string;
}

/** Makes a label from a string. */
export declare function makeLabel(text: string): Label;

export declare function Tag(props: { label: Label }): React.ReactElement;

export interface Scheme {
  readonly tokens: Record<string, string>;
}

/** Makes a scheme from any number of parts: its rest parameter may be left out. */
export declare function makeScheme(...parts: { tokens?: Record<string, string> }[]): Scheme;

export declare function Theme(props: { scheme: Scheme }): React.ReactElement;

export declare class Latch {
  readonly on: boolean;
}

/** Makes a latch from two required values and an optional third. */
export declare function makeLatch(label: string, on: boolean, hue?: string): Latch;

export declare function Gate(props: { latch: Latch }): React.ReactElement;

export declare class Grid {
  readonly cells: number;
}

/** Makes a grid: its first parameter is an object of params, a second one follows. */
export declare function makeGrid(options: { rows: string[] }, size: number): Grid;

export declare function Board(props: { grid: Grid }): React.ReactElement;

/** Makes a date: a type of TypeScript's own lib, which binds to no prop. */
export declare function makeDate(): Date;

export declare function Plot(props: {
  at: Date;
  config: { head?: string[] };
  rows: Record<string, { label?: string }>;
  bag: Bag<number>;
}): React.ReactElement;
