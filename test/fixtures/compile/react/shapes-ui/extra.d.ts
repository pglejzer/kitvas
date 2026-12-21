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

export declare enum Level {
  Low = 0,
  High = 1,
}

/** Required props typed by a numeric enum and by a string enum. */
export declare function Gauge(props: { level: Level; kind: Kind }): React.ReactElement;

export declare function Chip(props: ChipProps): React.ReactElement;
