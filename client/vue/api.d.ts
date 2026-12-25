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
import type { GlobalComponents, InputHTMLAttributes, Ref, ShallowUnwrapRef, VNode } from 'vue';

/** What a page writes stands wherever a component takes a node of Vue: a table's cell, a message. */
type AsNode = Omit<VNode, keyof ReactElement>;
declare module 'react' {
  namespace JSX {
    interface Element extends AsNode {}
  }
}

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
type OwnSlots<C> = Made<C> extends { $slots: infer S } ? S : unknown;
/**
 * The slots of a component: those its own type says, else those of the type it is registered under
 * for templates, by one of `Names`. A package may type its slots there alone.
 */
type SlotsOf<C, Names> =
  SaysSlots<OwnSlots<C>> extends true
    ? OwnSlots<C>
    : [Names & keyof GlobalComponents] extends [never]
      ? OwnSlots<C>
      : OwnSlots<GlobalComponents[Names & keyof GlobalComponents]>;
type EmitOf<C> = Made<C> extends { $emit: infer E } ? E : unknown;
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

/**
 * A function a person writes, called with `A`. Written as a method, it may type what it is handed
 * more narrowly: a Vue component names every value it may hold where a React one has a type
 * parameter.
 */
type Called<A extends unknown[], R> = { call(...args: A): R }['call'];

/** A listener as one function type written out; Vue's may be a list of them too. */
type Listener<T> = T extends (...args: infer A) => unknown
  ? Called<A, void>
  : T extends readonly unknown[] | undefined
    ? never
    : T;

/**
 * The content a prop takes for the slot of its name, where the prop takes words: content stands in
 * the place of the value, so in that of a flag, a choice or data it would take the value away.
 */
type Content<T, K, Slotted> =
  string extends NonNullable<T>
    ? K extends string
      ? Name<K> extends Slotted
        ? ReactElement
        : never
      : never
    : never;

/** The declared props; `Slotted` holds the names slots have as props. */
type Given<P, Slotted> = {
  [K in keyof P as K extends VueOwn
    ? never
    : string extends K
      ? never
      : IsPassedOn<P, K> extends true
        ? never
        : K extends string
          ? Name<K>
          : never]: K extends `on${Capitalize<string>}`
    ? Listener<P[K]>
    : P[K] | Content<P[K], K, Slotted>;
};

/** A record of `any` members (a table's row) as that `any`: a person's own type of it fits. */
type Data<T> = string extends keyof T ? (0 extends 1 & T[string] ? T[string] : T) : T;
type Filled<S> = S extends (...args: infer A) => unknown
  ? A extends [infer T, ...unknown[]]
    ? ReactElement | Called<[scope: { [K in keyof T]: Data<T[K]> }], ReactNode>
    : ReactElement
  : ReactElement;

/**
 * The prop of a slot: none for a `.` or a `:` in its name, which is for a value of the page's own data.
 * Names of a form (`cell-${string}`), of which an object may hold none, stay as they are spelled: the
 * page writes the slot's own name.
 */
type SlotName<K> = K extends 'default' | '*' | `${string}${'.' | ':'}${string}`
  ? never
  : string extends K
    ? never
    : K extends string
      ? Record<never, 1> extends Record<K, 1>
        ? K
        : Name<K>
      : never;
type Named<S> = { [K in keyof S as SlotName<K>]?: Filled<NonNullable<S[K]>> };
/** The slots `S` the types name, and those of `Drawn`, which only the component's code names. */
type Slots<S, Drawn> = Named<S> & {
  [K in Exclude<SlotName<Drawn>, keyof Named<S>>]?: ReactElement;
};

/** The names the types give the slots, without an index, which stands for any name. */
type SlotKeys<S> = keyof {
  [K in keyof S as string extends K ? never : number extends K ? never : K]: unknown;
};
/** Whether the types say which slots there are: they name some, or have none and no index. */
type SaysSlots<S> = [SlotKeys<S>] extends [never]
  ? unknown extends S
    ? false
    : string extends keyof S
      ? false
      : true
  : true;
/**
 * The children are the slot `default`: where the types or the code name it, and where the code may
 * draw any slot and the types do not say which.
 */
type Children<S, Drawn> = 'default' extends SlotKeys<S> | Drawn
  ? {
      children?:
        | ReactNode
        | (S extends { default?: infer D }
            ? Extract<Filled<NonNullable<D>>, (...args: never) => unknown>
            : never);
    }
  : '*' extends Drawn
    ? SaysSlots<S> extends true
      ? unknown
      : { children?: ReactNode }
    : unknown;

/**
 * The values the event `E` hands over, by the function `F` that sends it: called with an event's name
 * and its values, in one way for each event. An inference reads the last way alone, so each one read
 * is put before the rest (`Read`) until the event's comes last, or all are read.
 */
type Handed<F, E extends string, Read = unknown> = F extends (...args: infer A) => unknown
  ? A extends [infer N, ...infer V]
    ? Same<N, E> extends true
      ? V
      : Read extends F
        ? unknown[]
        : Handed<Read & F, E, Read & ((...args: A) => void)>
    : unknown[]
  : unknown[];

/**
 * The events of `Emitted` that no prop of `P` (the props, under React's names) is the listener of,
 * sent by `Emit`. `update:x` hands the new value of the prop `x`: the type leaves out its empty
 * values, so that the setter of a plain state takes it. Where no type tells the values, a parameter
 * without a type is `unknown`.
 */
type Events<P, Emitted extends string, Emit> = {
  [E in Emitted as Exclude<`on${Capitalize<Name<E>>}`, keyof P>]?: Called<
    E extends `update:${infer X}`
      ? Name<X> extends infer K extends keyof P
        ? [value: NonNullable<P[K]>]
        : Handed<Emit, E>
      : Handed<Emit, E>,
    void
  >;
};

/** The props the types give, and those of `Inherited` they lack, compared by their React names. */
type Props<C, Inherited, Slotted> = Given<PropsOf<C>, Slotted> &
  Omit<Given<Inherited, Slotted>, keyof Given<PropsOf<C>, never>>;

/**
 * The slots `S` whose names no prop of `P` has. TypeScript holds a prop to every form its name has too
 * (`steps` to `step${string}`), so a form takes the values of those props beside its slot.
 */
type Beside<S, P> = { [K in keyof S as Exclude<K, keyof P>]: S[K] | P[K & keyof P] };

/** `S`: the slots the types of `C` name. */
type Own<C, S, Drawn, Emitted extends string, Inherited> = Props<
  C,
  Inherited,
  keyof Slots<S, Drawn>
> &
  Events<Props<C, Inherited, never>, Emitted, EmitOf<C>> &
  Beside<Slots<S, Drawn>, Props<C, Inherited, never>> &
  Children<S, Drawn> &
  RefAttributes<Instance<C>> & { className?: string; style?: CSSProperties };

/** React's names of a field's state: a Vue component takes one only when it declares it. */
type FieldState = 'checked' | 'defaultChecked' | 'defaultValue' | 'onChange' | 'value';

export type OnReact<
  C,
  Drawn = '*',
  Emitted extends string = never,
  Inherited = unknown,
  Names = never,
> = FunctionComponent<
  Own<C, SlotsOf<C, Names>, Drawn, Emitted, Inherited> &
    Omit<
      AllHTMLAttributes<HTMLElement>,
      | keyof Own<C, SlotsOf<C, Names>, Drawn, Emitted, Inherited>
      | Exclude<FieldState, keyof PropsOf<C> | keyof Inherited>
      | 'children'
    >
>;

/**
 * What the types of `C` do not say of `Declared`, the props it declares at run time: all of them where
 * the package ships no types of it, else each prop whose change it tells of (`onUpdate:x` with no `x`),
 * as `v-model:x` takes both.
 */
export type Unsaid<C, Declared> = 0 extends 1 & C
  ? Declared
  : {
      [K in keyof Declared as `onUpdate:${K & string}` extends keyof PropsOf<C>
        ? K
        : never]: Declared[K];
    };

/**
 * `Drawn` names the slots the component's code draws, `*` when it may draw any, and `Emitted` the
 * events it declares, as Vue has them. `Inherited` holds the props its bases declare at run time,
 * which its types may lack, and `Names` the names a package may register it under for templates.
 */
export declare function onReact<
  C,
  Drawn extends string = '*',
  Emitted extends string = never,
  Inherited = unknown,
  Names extends string = never,
>(component: C): OnReact<C, Drawn, Emitted, Inherited, Names>;

/** What a composable gives, as a template sees it: a ref is its value. */
type Seen<T> =
  T extends Ref<infer V>
    ? V
    : T extends (...args: never) => unknown
      ? T
      : T extends object
        ? ShallowUnwrapRef<T>
        : T;

/** A composable as a React hook: it runs once, with the arguments of the first draw. */
export declare function onHook<A extends unknown[], T>(
  composable: (...args: A) => T,
): (...args: A) => Seen<T>;

/** The application of the page: what a package's own application is given. */
export declare const app: { use(plugin: unknown, ...options: unknown[]): unknown };
