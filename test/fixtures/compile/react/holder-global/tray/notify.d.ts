import type * as React from 'react';

/** A function that is called itself and holds others. */
export interface Notify {
  (message: string): number;
  success(message: React.ReactNode): number;
  dismiss(id?: number): void;
}
export declare const notify: Notify;

export declare function pause(count: number): void;

/** Text constants: a literal type has no declaration, and its members are the lib's. */
export declare const ONLY_DIGITS = '^\\d+$';
export declare const ONLY_CHARS = '^[a-z]+$';

/** React runs a hook in a component only. */
export declare function useTray(name: string): number;
