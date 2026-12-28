// The outputs a component's own code sends. A view that sends its outputs itself calls them in its
// listeners; one a class sends (from a listener it adds, a stream, an observer) is heard only where
// the copy makes that class.

import type { IrComponent } from '../../../ir.ts';
import { pattern } from '../members.ts';
import type { Shaped } from './rewrite.ts';

/** Whether the code of a class (`chain[0]`, then each class it extends) reads an output of `component`. */
export const sendsOutput = ({ events }: IrComponent, chain: Shaped[]): boolean =>
  events.some(({ name }) => {
    const read = new RegExp(`\\bthis\\s*\\.\\s*${pattern(name)}(?![\\w$])`);
    return chain.some(({ code }) => read.test(code));
  });
