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

/** Props of a union whose first branch alone has `as`, typed by the type parameter. */
export declare function Ticket<T extends React.ElementType = 'div'>(
  props: { as?: T; text?: string } | { onDismiss: () => void; text?: string },
): React.ReactElement;

export type MenuLinkProps ={ href: string; label: string; tone?: 'plain' };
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

/** A full skin, and the partial of it a provider takes. */
export interface Skin {
  fg: string;
  bg: string;
  gap: number;
}
export type SkinPart = Partial<Skin>;

export declare function SkinProvider(props: {
  skin?: SkinPart;
  children?: React.ReactNode;
}): React.ReactElement;

/** Not named for a provider: the same prop, no fits. */
export declare function SkinPanel(props: {
  skin?: SkinPart;
  children?: React.ReactNode;
}): React.ReactElement;

export declare const lightSkin: Skin;
export declare const darkSkin: Skin;
/** A value with no property in common with the skin. */
export declare const skinNote: { note: string };
/** A function that returns a skin. */
export declare function makeSkin(): Skin;

/** A mapped deep partial of a look. */
type DeepPart<T> = { [K in keyof T]?: DeepPart<T[K]> };
export interface Look {
  tint: { hue: string; depth: number };
  spacing: number;
}
export type LookOverride = DeepPart<Look>;

export declare function LookProvider(props: {
  look?: LookOverride;
  children?: React.ReactNode;
}): React.ReactElement;

export declare const baseLook: Look;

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

/** A prop typed as an exotic component fits no plain function; a plain function type does. */
export interface HolderProps {
  slot: React.ForwardRefExoticComponent<{ a?: string }>;
  memoSlot: React.MemoExoticComponent<React.FunctionComponent<{ a?: string }>>;
  onPick: () => void;
  onRead: (id: string) => number;
}

export declare function Holder(props: HolderProps): React.ReactElement;

/** Which props take an element: an element beside a render function, a node, an element alone. */
export interface TakerProps {
  beside: React.ReactNode | ((bag: { count: number }) => React.ReactElement);
  node: React.ReactNode;
  element: React.ReactElement;
  textOrFn: string | (() => React.ReactElement);
  loose: unknown;
  text: string;
}

export declare function Taker(props: TakerProps): React.ReactElement;

/** Which component props take a tag: React's element type does, a component type does not. */
export interface TagTakerProps {
  tagged: React.ElementType;
  made: React.ComponentType<{ isOpen: boolean }>;
}

export declare function TagTaker(props: TagTakerProps): React.ReactElement;

/** Rows a list holds: an element type that names the props of the row it takes. */
export interface RowProps<T> {
  id?: T;
  children?: React.ReactNode;
}
export type RowElement<T> = React.ReactElement<RowProps<T>>;

export declare function Row<T>(props: RowProps<T>): React.ReactElement;

/** A row whose props extend the props an element names. */
export interface WideRowProps<T> extends RowProps<T> {
  wide?: boolean;
}

export declare function WideRow<T>(props: WideRowProps<T>): React.ReactElement;

export interface CellProps {
  text?: string;
}

export declare function Cell(props: CellProps): React.ReactElement;

/** A list of rows: one or many. */
export declare function RowList<T>(props: {
  children: RowElement<T> | RowElement<T>[];
}): React.ReactElement;

/** A tuple of a row and a cell. */
export declare function RowPair<T>(props: {
  children: [RowElement<T>, React.ReactElement<CellProps>];
}): React.ReactElement;

/** Elements that name nothing. */
export declare function RowBare(props: { children: React.ReactElement }): React.ReactElement;
export declare function RowUnknown(props: {
  children: React.ReactElement<unknown>;
}): React.ReactElement;
export declare function RowShaped(props: {
  children: React.ReactElement<{ a: string }>;
}): React.ReactElement;

/** A deck whose children are deprecated, with a deprecated part. */
export declare const Deck: React.FunctionComponent<DeckProps> & {
  /** @deprecated Use `cards`. */
  Card: React.FunctionComponent<{ children?: React.ReactNode }>;
};

/** Functions whose first parameter is no object of props: an array and a string. */
export interface TallyRow {
  label: string;
}
export declare function Tally(rows: TallyRow[] | undefined): number;
export declare function Shout(text: string): string;
/** A parameter of `unknown` and an object of props keep a function a component. */
export declare function Whisper(props: unknown): React.ReactElement;
export declare function Beacon(props: { lit: boolean }): React.ReactElement;
