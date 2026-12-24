// What a catalog page is told of Vue. Its reader of contexts (`client/frame/page/react/contexts.ts`)
// puts its functions here before the kit runs; on any other page there are none. Imports nothing, as
// a page without Vue loads this file too.

type Key = string | symbol;

export type Reader = {
  /** The React contexts the runtime makes for itself. */
  own(...contexts: unknown[]): void;
  /** The React component a Vue component became. */
  bridged(component: unknown, made: unknown): void;
  /** An `inject` that found no value, with a default or not. */
  missed(key: Key): void;
  provided(key: Key): void;
};

export const reader: Partial<Reader> = {};
