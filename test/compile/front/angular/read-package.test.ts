// The Angular front end's reading of a package's declarations as text: what a class member is when
// the component stands alone (rules 2, 4, 8 and 9), what a class inherits from a base class of
// another package, and that reading a declaration runs none of its code.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type Declared,
  readPackage,
} from '../../../../src/compile/domain/front/angular/read-package.ts';
import { HOST_TAG } from '../../../../src/compile/domain/ir.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { folderSource, TINY, TINY_BASE } from '../../helpers/folder-source.ts';

const tiny = readPackage(folderSource(TINY), [folderSource(TINY_BASE)]);

function declared(className: string, from = tiny): Declared {
  const found = from.declared.find((one) => one.className === className);
  assert.ok(found, `${className} is declared`);
  return found;
}

/** A package of one module, `fesm2022/<name>.mjs`, whose text is `module`. */
function inline(name: string, module: string): PackageSource {
  const files: Record<string, string> = {
    'package.json': `{ "name": "${name}", "version": "1.0.0" }`,
    [`fesm2022/${name}.mjs`]: module,
  };
  return {
    name,
    version: '1.0.0',
    list: (folder) => (folder === 'fesm2022' ? [`${name}.mjs`] : []),
    read: (path) => files[path],
  };
}

/** The text of one component declaration of the class `type`; `extra` is one more line of it. */
const declare = (type: string, extra = ''): string =>
  [
    'class Holder {',
    '  static ɵcmp = i0.ɵɵngDeclareComponent({',
    '    minVersion: "14.0.0",',
    `    type: ${type},`,
    '    selector: "holder-one",',
    extra,
    '    template: "<b></b>",',
    '    isInline: true,',
    '    encapsulation: i0.ViewEncapsulation.None',
    '  });',
    '}',
  ].join('\n');

test("a field set once from the element's tag reads the tag", () => {
  assert.deepEqual(declared('TinyLink').returns._isAnchor, {
    expression: `${HOST_TAG} === 'a'`,
    call: false,
  });
});

test('a field others change is a state at its rest', () => {
  const menu = declared('TinyMenu');
  assert.equal(menu.states._open, 'false');
  assert.equal(menu.constants._open, undefined);
});

test("a signal's first argument is its rest", () => {
  assert.equal(declared('TinyField').states._focused, 'false');
});

test('a field nothing sets or queries is an unset state', () => {
  const tab = declared('TinyTab');
  assert.equal(tab.states._activeId, 'null');
  assert.equal(tab.states._body, undefined);
});

test('inputs a class inherits from a base are its inputs', () => {
  const kinds = (one: Declared) => one.inputs.map(({ name, kind }) => ({ name, kind }));
  assert.deepEqual(kinds(declared('TinyCard')), [
    { name: 'elevation', kind: 'number' },
    { name: 'outlined', kind: 'boolean' },
    { name: 'title', kind: 'string' },
  ]);
  const alone = readPackage(folderSource(TINY), []);
  assert.deepEqual(kinds(declared('TinyCard', alone)), [{ name: 'title', kind: 'string' }]);
});

test('reading a declaration runs none of its code, and the declaration is still read', () => {
  // A value that would set a flag on the real global object if it ran.
  const module = [
    'class Loose {',
    '  static ɵcmp = i0.ɵɵngDeclareComponent({',
    '    minVersion: "14.0.0",',
    '    version: "22.0.0",',
    '    type: Loose,',
    '    selector: "loose-one",',
    '    host: {',
    '      attributes: {',
    '        role: ({}).constructor.constructor("globalThis.kitvasDeclarationRan = true")()',
    '      }',
    '    },',
    '    template: "<b class=\\"loose\\">x</b>",',
    '    isInline: true,',
    '    encapsulation: i0.ViewEncapsulation.None',
    '  });',
    '}',
    'export { Loose };',
    '',
  ].join('\n');
  const found = declared('Loose', readPackage(inline('loose', module), []));
  assert.equal('kitvasDeclarationRan' in globalThis, false);
  assert.equal(found.selector, 'loose-one');
  assert.equal(found.template, '<b class="loose">x</b>');
  assert.equal(found.scoping, 'none');
  assert.equal(found.exported, true);
  assert.deepEqual(found.host.attributes, {});
});

test("an input's first value is read from the field or the constructor, never from a method", () => {
  const dial = declared('TinyDial');
  const first = (name: string) => dial.inputs.find((input) => input.name === name)?.initial;
  // `size` is set to 'large' by a method (a lifecycle hook sets it too late for the first draw).
  assert.equal(first('size'), null);
  // `shape` is set by the constructor to `inject(...).shape || 'round'`: the last literal.
  assert.equal(first('shape'), "'round'");
});

test('a member that only returns is folded, one that reads a bare name is not', () => {
  // `_arc` reads `Math` and `_inset` a constant of the module: neither is a name of the class.
  assert.deepEqual(declared('TinyDial').returns, {
    _big: { expression: '(this.radius > 5)', call: false },
    _tone: { expression: "(this.size === 'large') ? ('L') : ('S')", call: true },
  });
});

test('the folded members read the same with CRLF line ends', () => {
  const lf = folderSource(TINY);
  const crlf: PackageSource = { ...lf, read: (path) => lf.read(path)?.replace(/\n/g, '\r\n') };
  const found = readPackage(crlf, [folderSource(TINY_BASE)]);
  assert.deepEqual(declared('TinyDial', found).returns, declared('TinyDial').returns);
});

test('a declaration whose type is no identifier is not kept', () => {
  const module = [declare('Good'), declare('../page'), 'export { Good };'].join('\n');
  const found = readPackage(inline('named', module), []);
  assert.deepEqual(
    found.declared.map((one) => one.className),
    ['Good'],
  );
});

test('a name of the package that is no valid pattern is read as text', () => {
  // `x ** y` is a type no class has; the input's name holds a bracket.
  const module = [
    declare('x ** y'),
    declare('Good', '    inputs: { "a(b": "ab" },'),
    'export { Good };',
  ].join('\n');
  const found = readPackage(inline('odd', module), []);
  assert.deepEqual(
    found.declared.map((one) => one.className),
    ['Good'],
  );
  assert.deepEqual(
    found.declared[0]?.inputs.map((input) => input.name),
    ['a(b'],
  );
});
