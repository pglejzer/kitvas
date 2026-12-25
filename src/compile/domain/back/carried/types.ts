// The types of what a kit's copies carry: the kit's type check reads these and never the scripts,
// which have no types (`components/carried/runtime.d.ts`, `components/<Name>.carried.d.ts`).

/** The types of the class runtime (`CLASS_RUNTIME`). */
export const CLASS_RUNTIME_TYPES = `// Written by the compiler on every run; do not edit.
import type { ReactElement, ReactNode } from 'react';

/** A class of the package a copy carries (<Name>.carried.js). */
export type Carried = {
  /** The class: what asks for a provider it lists gets that provider's value. */
  type: new () => object;
  hooks: {
    changes: string;
    start: string[];
    check: string;
    shown: string[];
    checked: string[];
    end: string;
  };
  providers: (() => unknown)[];
  /** The classes of the package its class names: what something it builds may name to be drawn. */
  parts: readonly unknown[];
  /** The classes of the directives and pipes of the package its view makes, by their names. */
  directives: Record<string, unknown>;
  /** Only for a class whose code can make components of the package. */
  opens?: boolean;
  /** Only for a class of several tags: the classes of the directives each tag alone brings. */
  onTag?: Record<string, unknown[]>;
  /** Only for a class on a plain field that asks for the form's directive there: that directive's name in directives. */
  form?: string;
};

/** Hands the runtime the copies of the classes a copy's code can make, each with its tag; read as one is made. */
export declare function makes(copies: () => [copy: unknown, tag: string][]): void;

/** The instance of a pipe of the package the copy's view uses, made once for each place of the view; null when it did not start. */
export declare function piped(carried: Carried, instance: object | null, name: string, place: string): object | null;

/** The instance of a copy's carried class, kept across its renders; null until it is made, and when it did not start. model: the props of a copy given a form's value, or what hears it. */
export declare function useCarried(
  carried: Carried,
  tag: string,
  inputs: Record<string, unknown>,
  events: Record<string, unknown>,
  model?: { ngModel?: unknown; onNgModelChange?: (value: unknown) => void },
): object | null;

/**
 * The copy's element: each part drawn inside it finds the copy's instance as a parent. Null for a
 * part on a template while its template is drawn somewhere else. parts: its view is only templates,
 * or it stands on a template its parent's view draws ('template'): that parent decides where, and whether.
 * panel: what the view of a part only its trigger opens draws. held: what the template its class keeps
 * draws, where that stands beside what the view draws in place.
 */
export declare function asParent(
  instance: object | null,
  element: ReactElement,
  parts?: boolean | 'template',
  panel?: () => ReactNode,
  held?: () => ReactNode,
): ReactElement;

/** What a copy drawn open draws in place of its element: each part of it finds the copy's instance as a parent. */
export declare function asOpened(instance: object | null, panel: ReactNode): ReactElement | null;

/** What a slot of a copy's view draws, as the content of the copy's instance. */
export declare function projected(instance: object | null, value: ReactNode): ReactNode;

/** What a copy is given that no slot of its view drew, drawn off the page as its content. */
export declare function apart(instance: object | null, given: ReactNode[]): ReactNode;

/** What an outlet draws of the value it is given: the template an object holds, or the value. */
export declare function templateOf(value: unknown): unknown;

/** The items a copy reads for the parts it keeps: each reads its part's instance once its class keeps it. */
export declare function keptBy<T>(instance: object | null, member: string, items: T[]): T[];

/** The mark of an element of the copy's view the template names, or a directive on it (reads, each with its class): where its class finds them. */
export declare function refer(
  instance: object | null,
  name: string | null,
  reads?: Record<string, string>,
):((node: Element | null) => void) | undefined;

/** What the template reads by a name it gives an element of a loop, at a turn of that loop. */
export declare function named(instance: object | null, name: string, at: number): unknown;

/** What the view draws with the instances of parts it names (values): once each stands, or once they had their time to. */
export declare function awaited(instance: object | null, values: unknown[], drawn: ReactNode): ReactNode;

/** A template of the view its class keeps under name, drawn by draw with the context each caller gives; draw itself. */
export declare function fragmentOf<T>(instance: object | null, name: string, draw: T): T;

/**
 * The mark of an element of the view that makes directives of the package, given the reads of their
 * inputs and the listeners of their outputs, and the mark of the name its template gives it (refer),
 * when it gives one, or on a copy's own element the ref the copy was given.
 */
export declare function directed(
  carried: Carried,
  instance: object | null,
  bound: Record<string, Record<string, unknown>>,
  heard: Record<string, Record<string, (($event: unknown) => void) | undefined>>,
  mark?: unknown,
  around?: object[],
): (node: Element | null) => void;

/** An element of the view in the content of a part, drawn by draw with the parts it stands in there, which the directives it makes (directed) ask first. */
export declare function inPart(instance: object | null, draw: (around: object[]) => ReactNode): ReactNode;

/** The outlet of a copy's view: what its directive's code draws there, or what the copy is given. */
export declare function outlet(instance: object | null, children: ReactNode): ReactNode;

/**
 * What the directive of the package a template stands on draws in its place, given its inputs:
 * children draws the template itself with the context of its view, and calls a function the context
 * holds when calls is true: a function given is then no template.
 */
export declare function drawnBy(
  carried: Carried,
  name: string,
  inputs: Record<string, unknown>,
  children: (context: unknown, at: number) => ReactNode,
  calls?: boolean,
): ReactNode;

/** The part of the content a view made for an item of a list draws, by its context and its place among the views. */
export declare function contentAt(content: ReactNode, context: unknown, at: number): ReactNode;

/**
 * What the directives of a template shown somewhere else in the page draw, given the reads of their
 * inputs and the listeners of their outputs, the drawing one's first, and the names the template
 * gives them, each with its class.
 */
export declare function elsewhere(
  carried: Carried,
  instance: object | null,
  bound: Record<string, Record<string, () => unknown>>,
  heard: Record<string, Record<string, ($event: unknown) => void>>,
  reads: Record<string, string>,
  children: (context: unknown, at: number) => ReactNode,
): ReactNode;

/** Each member of fallback as the instance answers it, or as fallback holds it when it cannot; opened: what stands for each member the class has not set. */
export declare function carry<T extends object, O extends object>(instance: object | null, fallback: T, opened?: O): T & Omit<Partial<O>, keyof T>;

/** Sets a member a listener of the view writes, of the instance or of a value it holds; nothing where there is none. */
export declare function write(on: unknown, name: unknown, value: unknown): void;

/** Draws the copies again after a listener of the view ran a function a value of its class holds. */
export declare function drawsAgain(): void;

/** An output a listener of the view sends: the instance's own, or callback alone when it did not start. */
export declare function emits(
  instance: object | null,
  name: string,
  callback: ((...args: unknown[]) => void) | undefined,
  value?: unknown,
): void;
`;

/** The types of `components/<Name>.carried.js`. */
export const CARRIED_TYPES = [
  '// Written by the compiler on every run; do not edit.',
  "import type { Carried } from './carried/runtime';",
  '',
  'declare const carried: Carried;',
  'export default carried;',
  '',
].join('\n');
