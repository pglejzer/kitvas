// What a catalog page is told of Vue. Its readers of contexts and of effects
// (`client/frame/page/react/{contexts,effects}.ts`) put their functions here before the kit runs; on
// any other page there are none. Imports nothing, as a page without Vue loads this file too.

type Key = string | symbol;

export type Reader = {
  /** The React contexts the runtime makes for itself. */
  own(...contexts: unknown[]): void;
  /** The React component a Vue component became. */
  bridged(component: unknown, made: unknown): void;
  /** A key looked for among what is provided and found nowhere, with a default or not. */
  missed(key: Key): void;
  provided(key: Key): void;
  /** `job`, which runs later, as the work of the component at work now. */
  held(job: () => void): () => void;
};

export const reader: Partial<Reader> = {};
