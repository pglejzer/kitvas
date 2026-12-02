// The fixture package read once by the Angular front end, for the front end's tests. The parser is
// loaded the way kitvas's adapter loads it.

import assert from 'node:assert/strict';
import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import type { IrComponent, IrOpen } from '../../../src/compile/domain/ir.ts';
import type { AngularParser } from '../../../src/compile/ports/source.ts';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tinySources } from './folder-source.ts';

export const parser = await loadDep<AngularParser>('@angular/compiler', [PLUGIN_ROOT]);
export const tinyIr = angularPackage.ir(tinySources(), parser);

/** The component of the fixture's IR named `name`. */
export function named(name: string): IrComponent {
  const found = tinyIr.components.find((component) => component.name === name);
  assert.ok(found, `${name} is in the IR`);
  return found;
}

/** What a test of open members compares: each one's name, how it is read and whether it is look. */
export const opened = (component: IrComponent): Pick<IrOpen, 'name' | 'readBy' | 'look'>[] =>
  component.open.map(({ name, readBy, look }) => ({ name, readBy, look }));
