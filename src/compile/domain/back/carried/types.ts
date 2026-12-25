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
};

/** The instance of a pipe of the package the copy's view uses, made once for each place of the view; null when it did not start. */
export declare function piped(carried: Carried, instance: object | null, name: string, place: string): object | null;

/** The instance of a copy's carried class, kept across its renders; null until it is made, and when it did not start. */
export declare function useCarried(
  carried: Carried,
  tag: string,
  inputs: Record<string, unknown>,
  events: Record<string, unknown>,
): object | null;

/**
 * The copy's element: each part drawn inside it finds the copy's instance as a parent. Null for a
 * part on a template while its template is drawn somewhere else.
 */
export declare function asParent(
  instance: object | null,
  element: ReactElement,
): ReactElement | null;

/** What a slot of a copy's view draws, as the content of the copy's instance. */
export declare function projected(instance: object | null, value: ReactNode): ReactNode;

/** What a copy is given that no slot of its view drew, drawn off the page as its content. */
export declare function apart(instance: object | null, given: ReactNode[]): ReactNode;

/** What an outlet draws of the value it is given: the template an object holds, or the value. */
export declare function templateOf(value: unknown): unknown;

/** The items a copy reads for the parts it keeps: each reads its part's instance once its class keeps it. */
export declare function keptBy<T>(instance: object | null, member: string, items: T[]): T[];

/** The mark of an element of the copy's view the template names: where its class finds it. */
export declare function refer(
  instance: object | null,
  name: string,
): ((node: Element | null) => void) | undefined;

/** What the template reads by a name it gives an element of a loop, at a turn of that loop. */
export declare function named(instance: object | null, name: string, at: number): unknown;

/**
 * The mark of an element of the view that makes directives of the package, given the reads of their
 * inputs and the listeners of their outputs, and the mark of the name its template gives it (refer),
 * when it gives one, or on a copy's own element the ref the copy was given.
 */
export declare function directed(
  carried: Carried,
  instance: object | null,
  bound: Record<string, Record<string, unknown>>,
  heard: Record<string, Record<string, ($event: unknown) => void>>,
  mark?: unknown,
): (node: Element | null) => void;

/** The outlet of a copy's view: what its directive's code draws there, or what the copy is given. */
export declare function outlet(instance: object | null, children: ReactNode): ReactNode;

/**
 * What the directive of the package a template stands on draws in its place, given its inputs:
 * children draws the template itself with the context of its view.
 */
export declare function drawnBy(
  carried: Carried,
  name: string,
  inputs: Record<string, unknown>,
  children: (context: unknown) => ReactNode,
): ReactNode;

/** Each member of fallback as the instance answers it, or as fallback holds it when it cannot. */
export declare function carry<T extends object>(instance: object | null, fallback: T): T;

/** Sets a member of the instance a listener of the view writes; nothing when it did not start. */
export declare function write(instance: object | null, name: string, value: unknown): void;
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
