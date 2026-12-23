import type * as React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * How loud it is.
   * @default 'solid'
   */
  tone?: 'solid' | 'plain';
  size?: 'sm' | 'lg' | (string & {});
  icon?: React.ReactNode;
  onPress?: (event: React.MouseEvent) => void;
  /** @deprecated */
  kind?: string;
  label: string;
  count?: number;
  items?: string[];
  shape?: { radius: number };
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export declare function Button(props: ButtonProps): React.ReactElement;

export declare function CardSection(props: { children?: React.ReactNode }): React.ReactElement;

declare function CardFooter(props: { children?: React.ReactNode }): React.ReactElement;

export declare const Card: ((props: { children?: React.ReactNode }) => React.ReactElement) & {
  Section: typeof CardSection;
  Footer: typeof CardFooter;
};

export declare function Box<C extends React.ElementType = 'div'>(props: {
  as?: C;
  children?: React.ReactNode;
}): React.ReactElement;

export declare const ThemeContext: React.Context<string>;

/** Reads the theme. */
export declare function useTheme(): string;

export declare function formatPrice(value: number): string;

export declare const Slot: React.ForwardRefExoticComponent<{
  asChild?: boolean;
  children?: React.ReactElement;
}>;

export * as Sheet from './sheet';

// Only the declarations marked `export` leave the file: without this line a declaration file
// exports every top-level declaration, so CardFooter would be a flat export too.
export {};
