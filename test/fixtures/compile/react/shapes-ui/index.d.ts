import type * as React from 'react';

export interface TrayProps {
  /** The side it opens from. */
  side?: 'left' | 'right';
  open: boolean;
  children?: React.ReactNode;
}

/** A value typed as React's constructor type: a union of a function and a class. */
export declare const Tray: React.JSXElementConstructor<TrayProps>;

export interface FrameOwnProps {
  padded?: boolean;
}

/** Its own props, `as`, and the props of the element it draws as. */
export type FrameProps<C> = C extends React.ElementType
  ? FrameOwnProps & { as?: C } & Omit<React.ComponentPropsWithoutRef<C>, keyof FrameOwnProps | 'as'>
  : FrameOwnProps & { as: React.ElementType };

export declare function Frame<C = 'div'>(props: FrameProps<C>): React.ReactElement;

export type PillProps<As extends React.ElementType> = {
  as?: As;
  tone?: 'quiet' | 'loud';
} & Omit<React.ComponentPropsWithoutRef<As>, 'as' | 'tone'>;

export declare function Pill<As extends React.ElementType>(props: PillProps<As>): React.ReactElement;

export declare function Switch<M extends boolean = false>(props: {
  multiple?: M;
  label?: string;
}): React.ReactElement;

export type MenuLinkProps = { href: string; label: string; tone?: 'plain' };
export type MenuActionProps = { onPick: () => void; label: string; tone?: 'solid' };

export declare function Menu(props: MenuLinkProps | MenuActionProps): React.ReactElement;

// The `Omit` written in the parameter, as a compiled package's declarations write it: behind an
// alias of its own the type would carry that alias's name and no type arguments.
export declare function Shelf(
  props: Omit<
    { level?: 1 | 2 } & Omit<React.ComponentPropsWithoutRef<React.ElementType>, 'color'>,
    'ref'
  >,
): React.ReactElement;

/** A context's provider, typed with React's own provider props: its `value` is declared by React. */
export declare const Scope: React.ProviderExoticComponent<React.ProviderProps<string>>;

export interface DeskProps {
  onPick: () => string;
  onCount: () => number;
  onList: () => number[];
  onDone: () => void;
  onAny: () => unknown;
  label: string;
}

export declare function Desk(props: DeskProps): React.ReactElement;

/** A styled root the package declares in its types and never exports at run time. */
export declare const GhostRoot: React.FunctionComponent<{ children?: React.ReactNode }>;
