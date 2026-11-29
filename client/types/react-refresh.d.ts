// The part of React Refresh's runtime that the vendor part of a draft holds (ADR 0103,
// `client/frame/refresh/prologue.ts`). The package ships no types of its own.

declare module 'react-refresh/runtime' {
  /** Hooks into React's devtools hook on `globalObject`, which react-dom reads when it starts. */
  export function injectIntoGlobalHook(globalObject: object): void;
  /** Names a component: a later type under the same `id` is a new version of the same one. */
  export function register(type: unknown, id: string): void;
  /** What a component calls of hooks: a later version with another key starts with no state. */
  export function setSignature(
    type: unknown,
    key: string,
    forceReset?: boolean,
    getCustomHooks?: () => unknown[],
  ): void;
  /** The components a refresh drew again with their state, and those it drew from the start. */
  export type RefreshUpdate = { updatedFamilies: Set<unknown>; staleFamilies: Set<unknown> };
  /**
   * Draws every root again with the types registered since the last call; `null` when none was.
   * It throws what React threw while it drew.
   */
  export function performReactRefresh(): RefreshUpdate | null;
}
