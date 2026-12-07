// Packages a test writes in place: each module's text under `fesm2022/`, a declaration in the shape
// the source's build writes it, and the IR the Angular front end reads from such a package. The
// packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import type { Ir, IrComponent } from '../../../src/compile/domain/ir.ts';
import type { PackageSource } from '../../../src/compile/ports/source.ts';
import { parser } from './tiny-ir.ts';

/** A package `name` whose `fesm2022/` folder holds `modules`, each by its file name. */
export function modulesOf(name: string, modules: Record<string, string>): PackageSource {
  const files: Record<string, string> = {
    'package.json': JSON.stringify({ name, version: '1.0.0' }),
  };
  for (const [file, text] of Object.entries(modules)) files[`fesm2022/${file}`] = text;
  return {
    name,
    version: '1.0.0',
    list: (folder) => (folder === 'fesm2022' ? Object.keys(modules) : []),
    read: (path) => files[path],
  };
}

/**
 * A package of one module, `fesm2022/<name>.mjs`: `lines` (constants and classes), then the export
 * line of `exported`.
 */
export const packageOf = (name: string, lines: string[], exported: string[]): PackageSource =>
  modulesOf(name, {
    [`${name}.mjs`]: [...lines, `export { ${exported.join(', ')} };`, ''].join('\n'),
  });

/**
 * A package `name` of one module, `fesm2022/<file>.mjs`, that holds `lines` and exports `exported`;
 * its manifest's main entry names the declaration file `types/<file>.d.ts`, which holds `types`.
 */
export function packageWith(
  name: string,
  file: string,
  lines: string[],
  exported: string[],
  types: string,
): PackageSource {
  const text = [...lines, `export { ${exported.join(', ')} };`, ''].join('\n');
  const source = modulesOf(name, { [`${file}.mjs`]: text });
  const main = { types: `./types/${file}.d.ts`, default: `./fesm2022/${file}.mjs` };
  const manifest = JSON.stringify({ name, version: '1.0.0', exports: { '.': main } });
  return {
    ...source,
    read: (path) => {
      if (path === 'package.json') return manifest;
      if (path === `types/${file}.d.ts`) return types;
      return source.read(path);
    },
  };
}

/** A declaration file: the framework's import, `lines`, then the export line of `exported`. */
export const typesOf = (lines: string[], exported: string[]): string =>
  ["import * as i0 from '@angular/core';", ...lines, `export { ${exported.join(', ')} };`, ''].join(
    '\n',
  );

/** A declared class `head` whose body is `members`, then the static field of its declaration. */
export function declared(
  head: string,
  members: string[],
  kind: 'cmp' | 'dir',
  selector: string,
): string[] {
  const type = /^[\w$]+/.exec(head)?.[0] ?? '';
  const field =
    kind === 'cmp'
      ? `static ɵcmp: i0.ɵɵComponentDeclaration<${type}, "${selector}", never, {}, {}, never, never, true, never>;`
      : `static ɵdir: i0.ɵɵDirectiveDeclaration<${type}, "${selector}", never, {}, {}, never, never, true, never>;`;
  return [`declare class ${head} {`, ...members.map((one) => `    ${one}`), `    ${field}`, '}'];
}

/** The static field of each kind of declaration. */
const FIELD = { Component: 'cmp', Directive: 'dir', Pipe: 'pipe' } as const;

/** One class and its declaration: `members` are lines of its body, `fields` entries as text. */
export function declaration(
  head: string,
  kind: keyof typeof FIELD,
  fields: string[],
  members: string[] = [],
): string {
  const type = /class ([\w$]+)/.exec(head)?.[1] ?? '';
  return [
    `${head} {`,
    ...members.map((one) => `  ${one}`),
    `  static ɵ${FIELD[kind]} = i0.ɵɵngDeclare${kind}({`,
    '    minVersion: "14.0.0",',
    '    version: "22.0.0",',
    `    type: ${type},`,
    '    isStandalone: true,',
    ...fields.map((one) => `    ${one},`),
    ...(kind === 'Component' ? ['    encapsulation: i0.ViewEncapsulation.None,'] : []),
    '    ngImport: i0',
    '  });',
    '}',
  ].join('\n');
}

/** A component's selector, template and sheet, as entries of its declaration. */
export const drawn = (selector: string, template: string, css = ''): string[] => [
  `selector: ${JSON.stringify(selector)}`,
  `template: ${JSON.stringify(template)}`,
  `styles: ${JSON.stringify(css === '' ? [] : [css])}`,
];

/** The IR the Angular front end reads from `source`, with no base package. */
export const irOfPackage = (source: PackageSource): Ir =>
  angularPackage.ir({ source, bases: [] }, parser);

/** The component of `ir` named `name`, which must be there. */
export function componentIn(ir: Ir, name: string): IrComponent {
  const found = ir.components.find((component) => component.name === name);
  assert.ok(found, `${name} is in the IR`);
  return found;
}
