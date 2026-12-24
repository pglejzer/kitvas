// The types a kit's files see for `kitvas-vue`: a Vue component's props, events and slots as the
// props of a React component. The names follow `givenOf` (`bridge/given.ts`).

import type {
  AllHTMLAttributes,
  CSSProperties,
  FunctionComponent,
  ReactElement,
  ReactNode,
  RefAttributes,
} from 'react';
import type { InputHTMLAttributes } from 'vue';

/**
 * What a component gives: its props and slots. One made with options is a constructor, and may be
 * two (its props in one, its slots in another), so both are read; a plain function has its props
 * and slots in what it is called with.
 */
type Made<C> = C extends { new (...args: never): infer A; new (...args: never): infer B }
  ? A & B
  : C extends (props: infer P, context: infer X) => unknown
    ? { $props: P } & (NonNullable<X> extends { slots: infer S } ? { $slots: S } : unknown)
    : unknown;
type PropsOf<C> = Made<C> extends { $props: infer P } ? P : unknown;
type SlotsOf<C> = Made<C> extends { $slots: infer S } ? S : unknown;
/** What a `ref` gets of a component made with options: its public instance, with its methods. */
type Instance<C> = C extends { new (...args: never): unknown }
  ? Made<C> & { $el: HTMLElement }
  : unknown;

type Camel<S extends string> = S extends `${infer A}-${infer B}`
  ? `${A}${Capitalize<Camel<B>>}`
  : S;
/** `onUpdate:modelValue` as `onUpdateModelValue`. */
type Name<S extends string> = S extends `${infer A}:${infer B}`
  ? `${Camel<A>}${Capitalize<Name<B>>}`
  : Camel<S>;

type VueOwn =
  | 'key'
  | 'ref'
  | 'ref_for'
  | 'ref_key'
  | 'class'
  | 'style'
  | `onVnode${string}`
  | `v-slot:${string}`
  | 'v-slots'
  | '$children';

type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/**
 * Whether a prop is one of Vue's HTML attributes passed on, which React's attributes cover. Only a
 * component that takes the whole set (`itemscope` with it) passes them on: in any other, a `title`
 * or a `color` of the same type is its own prop.
 */
type IsPassedOn<P, K> = 'itemscope' extends keyof P
  ? K extends keyof P & keyof InputHTMLAttributes
    ? Same<P[K], InputHTMLAttributes[K]>
    : false
  : false;

/** A listener as one function type written out; Vue's may be a list of them too. */
type Listener<T> = T extends (...args: infer A) => unknown
  ? (...args: A) => void
  : T extends readonly unknown[] | undefined
    ? never
    : T;

type Given<P> = {
  [K in keyof P as K extends VueOwn
    ? never
    : string extends K
      ? never
      : IsPassedOn<P, K> extends true
        ? never
        : K extends string
          ? Name<K>
          : never]: K extends `on${Capitalize<string>}` ? Listener<P[K]> : P[K];
};

type Filled<S> = S extends (...args: infer A) => unknown
  ? A extends [infer T, ...unknown[]]
    ? ReactElement | ((scope: T) => ReactNode)
    : ReactElement
  : ReactElement;

/** The slots a prop can name: a `.` or a `:` in a name is for a value of the page's own data. */
type Named<S, P> = {
  [K in keyof S as K extends 'default' | `${string}${'.' | ':'}${string}`
    ? never
    : string extends K
      ? never
      : K extends string
        ? Name<K> extends keyof P
          ? never
          : Name<K>
        : never]?: Filled<NonNullable<S[K]>>;
};

type Children<S> = S extends { default?: infer D }
  ? {
      children?: ReactNode | Extract<Filled<NonNullable<D>>, (...args: never) => unknown>;
    }
  : { children?: ReactNode };

type Own<C> = Given<PropsOf<C>> &
  Named<SlotsOf<C>, Given<PropsOf<C>>> &
  Children<SlotsOf<C>> &
  RefAttributes<Instance<C>> & { className?: string; style?: CSSProperties };

/** React's names of a field's state: a Vue component takes one only when it declares it. */
type FieldState = 'checked' | 'defaultChecked' | 'defaultValue' | 'onChange' | 'value';

export type OnReact<C> = FunctionComponent<
  Own<C> &
    Omit<AllHTMLAttributes<HTMLElement>, keyof Own<C> | Exclude<FieldState, keyof PropsOf<C>>>
>;

export declare function onReact<C>(component: C): OnReact<C>;

/** The application of the page: what a package's own application is given. */
export declare const app: { use(plugin: unknown, ...options: unknown[]): unknown };
