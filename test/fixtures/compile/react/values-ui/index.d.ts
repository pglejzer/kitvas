import type * as React from 'react';

/** Where a step stands: an object that holds an object. */
export interface Place {
  row: number;
  cell: { name: string };
}

/** A step of a trail. */
export interface Step {
  id: string;
  title: string;
  place: Place;
  hint?: string;
}

/** A list of objects, and one of its items alone. */
export declare function Trail(props: { steps: Step[]; last?: Step }): React.ReactElement;

/** The object a step holds, taken as a prop of its own. */
export declare function Pin(props: { place: Place }): React.ReactElement;

/** An object that holds a list of itself. */
export interface Twig {
  name: string;
  twigs: Twig[];
}

export declare function Hedge(props: { twig: Twig }): React.ReactElement;

/** What a drawer starts with: an initial flag, a required name, a flag of no initial state. */
export declare function Drawer(props: {
  start: { defaultOpen?: boolean; name: string; compact?: boolean };
}): React.ReactElement;

/** What a hook gives, from options the empty object fills too. */
export interface Ledger {
  readonly open: boolean;
}
export declare function useLedger(options?: {
  defaultOpened?: boolean;
  defaultName?: string;
  color?: string;
}): Ledger;

/** What a frame's ref holds: nothing the page gives. */
export interface FrameHandle {
  focus(): void;
}

/** Members that hold `null`: one of a plain object, one of React's ref object. */
export declare function Dock(props: {
  state: { since: Date | null; label: string };
  frame: React.RefObject<FrameHandle | null>;
  note?: string;
}): React.ReactElement;

/** A lib class, a lib class that may be left out, an element of the page. */
export declare function Upload(props: {
  file: File;
  day?: Date;
  into: HTMLElement;
}): React.ReactElement;

/** What reads a text, and the two values of the module: one is an adapter. */
export interface Adapter {
  readonly name: string;
  load(text: string): string;
}
export declare const measures: { readonly wide: number };
export declare const plain: Adapter;

/** A required object, the same one optional, and an object the empty one fills. */
export declare function Reader(props: {
  adapter: Adapter;
  spare?: Adapter;
  options: { wide?: number };
}): React.ReactElement;

/** The base of every layout: abstract, so `new` makes none. */
export declare abstract class Layout<O> {
  abstract measure(options: O): number;
}
export interface LayoutClass<O> {
  new (): Layout<O>;
}
export declare class RowLayout<O> extends Layout<O> {
  measure(options: O): number;
}

/** A generic component that takes a layout's class or a layout. */
export declare function Scroller<O>(props: {
  layout: LayoutClass<O> | Layout<O>;
  options?: O;
}): React.ReactElement;

/** An interface, and the class of the module that implements it. */
export interface Choice {
  readonly picked: number;
  toggle(key: string): void;
}
export declare class Chosen implements Choice {
  constructor(limit: number, label?: string);
  readonly picked: number;
  readonly limit: number;
  toggle(key: string): void;
}

export declare function Rows(props: { choice?: Choice }): React.ReactElement;
export declare function Bin(props: { choice: Choice }): React.ReactElement;

/** Props an element of the page fills, and ones it does not. */
export declare function Spot(props: {
  target?: string | React.RefObject<HTMLElement | null>;
  anchor?: HTMLElement;
  host?: Element | null;
  style?: object;
  data?: unknown;
  named?: { tagName: string };
  view?: Window;
}): React.ReactElement;

/** A day of a month: a class only the package makes. */
export declare class Day {
  private readonly stamp: number;
  readonly date: number;
}

export declare function MonthBody(props: {
  children: (day: Day) => React.ReactElement;
}): React.ReactElement;
export declare function MonthCell(props: { day: Day }): React.ReactElement;

/** What a picker hands to the input it is given. */
export interface InputParams {
  id: string;
  disabled: boolean;
  slotProps: { input: { size: number }; label: { shrink: boolean } };
}

export declare function Picker(props: {
  renderInput: (params: InputParams) => React.ReactNode;
  renderText: (text: string) => React.ReactNode;
  renderEnd: () => React.ReactNode;
  onPick: (day: Day) => void;
}): React.ReactElement;

/** It takes what a picker hands on but one member of `slotProps`. */
export declare function BareField(props: {
  id?: string;
  disabled?: boolean;
  slotProps?: { input?: { size?: number } };
}): React.ReactElement;

/** It takes all a picker hands on. */
export declare function Field(props: {
  id?: string;
  disabled?: boolean;
  slotProps?: { input?: { size?: number }; label?: { shrink?: boolean } };
  tone?: string;
}): React.ReactElement;

/** Styles, records of them, and what takes none. */
export declare function Paint(props: {
  look?: React.CSSProperties;
  parts: Record<string, React.CSSProperties>;
  tints: Record<string, { label?: string; color?: string }>;
  widths: Record<string, { width?: string | number }>;
  anything?: object;
  tone?: string;
}): React.ReactElement;
