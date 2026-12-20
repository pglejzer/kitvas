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

// Unions whose branches all declare the same props, each branch requiring one and barring the
// others (`?: undefined` or `?: never`): the union's own property of each is optional, as one
// branch has it optional.

/** An intersection of its own props with a union of two labels, one of them required. */
export type StripProps = { dense?: boolean } & (
  | { caption: string; captionedBy?: undefined }
  | { caption?: undefined; captionedBy: string }
);

export declare function Strip(props: StripProps): React.ReactElement;

type TabsetHeld = { value: string; defaultValue?: never; onValueChange: (value: string) => void };
type TabsetFree = { defaultValue: string; value?: never; onValueChange?: (value: string) => void };

/** Held or free, behind React's props-with-children. */
export type TabsetProps = React.PropsWithChildren<
  (TabsetHeld | TabsetFree) & { tone?: 'quiet' | 'loud' }
>;

export declare function Tabset(props: TabsetProps): React.ReactElement;

/** Drawn by a render function or by its children, one of the two required. */
export type PasscodeProps = { length?: number } & (
  | { render: (slots: { count: number }) => React.ReactNode; children?: never }
  | { render?: never; children: React.ReactNode }
);

/** Behind a forwarded ref. */
export declare const Passcode: React.ForwardRefExoticComponent<
  PasscodeProps & React.RefAttributes<HTMLInputElement>
>;

/** Each branch requires `children` of its own type: the union's is wider than either. */
export type LockProps = { gap?: number } & (
  | { forward: false; children: string }
  | { forward: true; children: React.ReactElement }
);

export declare function Lock(props: LockProps): React.ReactElement;

// Children of elements only, joined with React's node by props-with-children or by HTML attributes:
// the join spreads over the node's union into an element with a string, a number, and so on.

export type RosterProps = { children: React.ReactElement[] | React.ReactElement; open?: boolean };

export declare const Roster: React.FC<React.PropsWithChildren<RosterProps>>;

export declare const RosterHandle: React.ForwardRefExoticComponent<
  { children: React.ReactElement } & React.HTMLAttributes<HTMLElement> &
    React.RefAttributes<HTMLElement>
>;

/** A slot's props whose `children` the package types loosely, as a parsed JSON value is typed. */
type LooseSlotProps = {
  children?: ReturnType<typeof JSON.parse>;
  extra?: ReturnType<typeof JSON.parse>;
};

/** The loose type absorbs the other member's in the joined property; a use is held to each. */
export type StackProps = LooseSlotProps & {
  children: React.ReactElement[] | React.ReactElement;
  animate?: boolean;
};

export declare function Stack(props: StackProps): React.ReactElement;

export interface FinderProps {
  /** Returns React's node type. */
  renderField: (params: { id: string }) => React.ReactNode;
  /** A generic signature that returns an element. */
  renderHandle: <T extends { id: string }>(props: T) => React.ReactElement;
  /** An intersection of signatures: a value both take is a number. */
  getKey: ((item: never) => string | number) & ((item: string) => number);
  label: string;
}

export declare function Finder(props: FinderProps): React.ReactElement;

/** An id made of two words around a colon, or a word and a number. */
export type HandleId = `${string}:${string}` | `${string}:${number}`;

export declare function Splitter(props: { id: HandleId; label?: string }): React.ReactElement;

/** A styled root the package declares in its types and never exports at run time. */
export declare const GhostRoot: React.FunctionComponent<{ children?: React.ReactNode }>;

/** The colours a paint provider hands down. */
export interface PaintPalette {
  ink: string;
  ground: string;
}

/** A provider of the page whose required palette a value export of its type fills. */
export declare function PaintProvider(props: {
  palette: PaintPalette;
  children?: React.ReactNode;
}): React.ReactElement;

/** The package's own palette. */
export declare const basePalette: PaintPalette;

/** A measure no export of the package holds. */
export interface Unit {
  step: number;
}

/** A provider whose required unit nothing fills. */
export declare function RulerProvider(props: {
  unit: Unit;
  children?: React.ReactNode;
}): React.ReactElement;

/** A sheet and a group of sheets, both drawn alone. */
export declare function Sheet(props: { children?: React.ReactNode }): React.ReactElement;
export declare function SheetGroup(props: { children?: React.ReactNode }): React.ReactElement;

/** A family of flat exports around a root. */
export declare function FoldRoot(props: { children?: React.ReactNode }): React.ReactElement;
export declare function FoldItem(props: {
  value: string;
  children?: React.ReactNode;
}): React.ReactElement;
export declare function FoldItemTrigger(props: { children?: React.ReactNode }): React.ReactElement;

export interface DeckProps {
  /** @deprecated Use `cards`. */
  children?: React.ReactNode;
  cards?: string[];
}

export interface BadgeBase {
  /**
   * The badge's text.
   * @since 2
   */
  text?: string;
  size?: 'sm' | 'lg';
}

export declare function BadgeDirect(props: BadgeBase): React.ReactElement;

/** The same prop reached through a mapped type: a new symbol with the same declaration. */
export declare function BadgeMapped(props: Partial<Omit<BadgeBase, 'size'>> & { dense?: boolean }): React.ReactElement;

/** A deck whose children are deprecated, with a deprecated part. */
export declare const Deck: React.FunctionComponent<DeckProps> & {
  /** @deprecated Use `cards`. */
  Card: React.FunctionComponent<{ children?: React.ReactNode }>;
};
