import type * as React from 'react';

declare function SheetRoot(props: { children?: React.ReactNode }): React.ReactElement;

/** The panel of the sheet. */
declare const SheetPanel: React.ForwardRefExoticComponent<{ children?: React.ReactNode }>;

declare const sheetSizes: { small: number };

// Two parts of its own, two flat exports under other names, and a value that is no component.
export { SheetRoot as Root, SheetPanel as Panel, sheetSizes as Sizes };
export { CardSection as Section, Slot as Trigger } from './index';
