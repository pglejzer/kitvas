import type * as React from 'react';

/** The variants a project may add to, by augmenting this module. */
export interface ChipVariants {
  solid: true;
  outline: true;
}

export declare enum Kind {
  Info = 'info',
  Warn = 'warn',
}

export interface ChipProps {
  variant?: keyof ChipVariants;
  value?: unknown;
  kind?: Kind;
  children?: React.ReactNode;
}

export declare function Chip(props: ChipProps): React.ReactElement;
