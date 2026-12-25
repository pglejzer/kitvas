// A component with several tags, one directive of its package matched by each: a copy makes the
// directive the tag it is drawn with brings, and no other. The component finds it as it starts, it
// finds the component, and a part drawn inside finds it too. What that directive takes and tells are
// props of the copy; its content query finds the parts the copy is given, and the attributes its
// host gives stand on the element, as those of any directive of a view do. Needs Chrome, Edge or
// Chromium; skips when none starts. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Compiled } from '../../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-field',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject } from '@tiny/core';",
        declaration('class TinyPair', 'Directive', ['selector: "wd-field-pair"']),
        declaration(
          'class TinySecret',
          'Directive',
          [
            'selector: "wd-field-secret"',
            'host: { classAttribute: "wd-field-hidden", properties: { "class.wd-field-shut": "shut" } }',
          ],
          [
            'field = inject(TinyField, { host: true });',
            'shut = true;',
            'constructor() {',
            "  this.field.kind = 'secret';",
            '}',
          ],
        ),
        declaration(
          'class TinyDot',
          'Directive',
          ['selector: "[wd-dot]"'],
          [
            '_element = inject(ElementRef).nativeElement;',
            '_secret = inject(TinySecret, { host: true, optional: true });',
            'ngOnInit() {',
            "  this._element.setAttribute('data-secret', String(this._secret !== null));",
            '}',
          ],
        ),
        declaration(
          'class TinyField',
          'Component',
          [
            ...drawn(
              'wd-field,wd-field-pair,wd-field-secret',
              '<b [attr.data-cells]="_cells()" [attr.data-kind]="kind"></b><i wd-dot></i>',
            ),
            'inputs: { kind: "kind" }',
          ],
          [
            "kind = 'open';",
            '_pair = inject(TinyPair, { self: true, optional: true });',
            '_cells() {',
            '  const pair = this._pair;',
            "  return pair ? 'two' : 'one';",
            '}',
          ],
        ),
      ],
      ['TinyPair', 'TinySecret', 'TinyDot', 'TinyField'],
    ),
  ),
  noValues,
);

test('a copy drawn with one of its several tags makes the directive that tag brings, and only that one', async (t) => {
  const page = await pressed(
    t,
    COMPILED,
    'TinyField',
    '<TinyField /><TinyField tag="wd-field-pair" /><TinyField tag="wd-field-secret" />',
    [],
  );
  if (page === undefined) return;
  const of = (tag: string): string =>
    new RegExp(`<${tag}(?![\\w-])[\\s\\S]*?</${tag}>`).exec(page)?.[0] ?? '';

  const plain = of('wd-field');
  assert.match(plain, /data-cells="one"/, plain);
  assert.match(plain, /data-kind="open"/, plain);
  assert.match(plain, /data-secret="false"/, plain);
  assert.doesNotMatch(plain, /wd-field-(?:hidden|shut)/, plain);

  // Failed before: no tag of several brought its directive, so the class found none: "one".
  const pair = of('wd-field-pair');
  assert.match(pair, /data-cells="two"/, pair);
  assert.match(pair, /data-kind="open"/, pair);

  // Failed before: the directive that sets the kind was never made: "open", and no class of its host.
  const secret = of('wd-field-secret');
  assert.match(secret, /data-cells="one"/, secret);
  assert.match(secret, /data-kind="secret"/, secret);
  assert.match(secret, /<wd-field-secret[^>]*wd-field-hidden/, secret);
  assert.match(secret, /<wd-field-secret[^>]*wd-field-shut/, secret);
  // Failed before: the part inside found no such directive on the element around it: "false".
  assert.match(secret, /data-secret="true"/, secret);
});

/** A search whose second tag brings a directive with an input, an output and a query of its own. */
const SEARCH = describeIr(
  irOfPackage(
    packageOf(
      'wd-search',
      [
        "import * as i0 from '@tiny/core';",
        "import { EventEmitter, inject } from '@tiny/core';",
        declaration('class TinyMark', 'Component', drawn('wd-mark', '<u>{{ _at() }}</u>'), [
          '_at() {',
          '  const at = 1;',
          '  return at;',
          '}',
        ]),
        declaration(
          'class TinyGlyph',
          'Directive',
          [
            'selector: "[wd-glyph]"',
            'inputs: { kind: "kind" }',
            'host: { properties: { "attr.aria-label": "_label()" } }',
          ],
          [
            "kind = '';",
            '_label() {',
            '  const kind = this.kind;',
            "  return kind + ' glyph';",
            '}',
          ],
        ),
        declaration(
          'class TinySeek',
          'Directive',
          [
            'selector: "wd-search-seek"',
            'inputs: { look: "look" }',
            'outputs: { sought: "sought" }',
            'host: { attributes: { "data-own": "seek" }, properties: { "attr.data-look": "look" } }',
            'queries: [{ propertyName: "mark", first: true, predicate: TinyMark, descendants: true }]',
          ],
          // A class that names itself is given another name by the bundler: it is known by itself.
          ["look = 'plain';", 'sought = new EventEmitter();', 'mark;', '_kind = TinySeek;'],
        ),
        declaration(
          'class TinySearch',
          'Component',
          drawn(
            'wd-search,wd-search-seek',
            '<button (click)="_go()">{{ _word() }}</button><i wd-glyph kind="near" [attr.data-mark]="_marked()"></i><ng-content></ng-content>',
          ),
          [
            '_seek = inject(TinySeek, { self: true, optional: true });',
            '_go() {',
            '  const seek = this._seek;',
            '  seek.sought.emit(seek.look);',
            '}',
            '_word() {',
            '  const seek = this._seek;',
            "  return seek ? seek.look : 'none';",
            '}',
            '_marked() {',
            '  const seek = this._seek;',
            "  return seek && seek.mark ? 'yes' : 'no';",
            '}',
          ],
        ),
      ],
      ['TinyMark', 'TinyGlyph', 'TinySeek', 'TinySearch'],
    ),
  ),
  noValues,
);

/** A person's page: a search by its second tag, which says what it is told. */
const PAGE = `import { useState } from 'react';
import { TinyMark } from './TinyMark';
import { TinySearch } from './TinySearch';

export function SearchPage() {
  const [said, setSaid] = useState('');
  return (
    <>
      <TinySearch tag="wd-search-seek" look="far" onSought={(word) => setSaid(String(word))}>
        <TinyMark />
      </TinySearch>
      <output>{said}</output>
    </>
  );
}
`;

test('what the directive a tag brings takes and tells are props of the copy', () => {
  const names = componentOf(SEARCH, 'TinySearch').props.map((prop) => prop.name);
  // Failed before: the entry named only the tag and the children.
  assert.deepEqual(names, ['tag', 'children', 'look', 'onSought']);
});

test('the directive a tag brings is given its input and callback, finds its part in the content, and its host attributes stand on the element', async (t) => {
  const files = [...SEARCH.files, { path: 'components/SearchPage.tsx', text: PAGE }];
  const search: Compiled = { ...SEARCH, files };
  const page = await pressed(t, search, 'SearchPage', '<SearchPage />', ['wd-search-seek button']);
  if (page === undefined) return;
  // Failed before: the input went to the element as an attribute, and the class read "plain".
  assert.match(page, /<button[^>]*>far<\/button>/, page);
  assert.doesNotMatch(page, / look="/, page);
  // Failed while a directive was known by its class's name: the class asked one and a page heard another.
  assert.match(page, /<output>far<\/output>/, page);
  // Failed before: the host of a directive gave its element classes, styles and listeners alone.
  assert.match(page, /<wd-search-seek[^>]* data-own="seek"/, page);
  assert.match(page, /<wd-search-seek[^>]* data-look="far"/, page);
  assert.match(page, /<i[^>]* aria-label="near glyph"/, page);
  // Failed before: only the class of a copy was given what its content queries ask for.
  assert.match(page, /<i[^>]* data-mark="yes"/, page);
});
