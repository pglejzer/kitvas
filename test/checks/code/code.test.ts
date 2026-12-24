import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  importFindings,
  outsideImports,
  rawControlFindings,
} from '../../../src/checks/domain/code/code.ts';
import type { IdEntry } from '../../../src/checks/domain/code/ids.ts';
import { inTime } from '../../helpers/in-time.ts';

const FILE = 'src/tsx/sections/Hero.tsx';

const CODE = [
  "import { Button, Card as Box, type ButtonProps, ICON_PATHS } from '@kit';",
  "import type { Thing } from '@kit';",
  "import { useState } from 'react';",
  "import { Row } from './Row.tsx';",
  'import {',
  '  Icon,',
  '  Table,',
  "} from '@kit';",
  "import dayjs from 'dayjs';",
  "import 'normalize.css';",
  "// import { Nope } from 'nope';",
  "import '../../scss/sections/hero.scss';",
  "import styles from './hero.module.css';",
].join('\n');

test('imports come from the kit, React or the draft; kit names are catalog components', () => {
  const findings = importFindings({
    file: FILE,
    text: CODE,
    components: new Set(['Button', 'Card', 'Icon']),
    iconPackage: null,
  });
  assert.deepEqual(
    findings.map((finding) => [
      finding.rule,
      finding.severity,
      finding.line,
      finding.column,
      finding.message.params,
    ]),
    [
      ['ds/not-in-catalog', 'fix', 1, 49, { name: 'ICON_PATHS' }],
      ['ds/not-in-catalog', 'fix', 7, 3, { name: 'Table' }],
      ['ds/foreign-import', 'fix', 9, 1, { source: 'dayjs' }],
      ['ds/foreign-import', 'fix', 10, 1, { source: 'normalize.css' }],
      ['ds/style-import', 'fix', 12, 1, { source: '../../scss/sections/hero.scss' }],
      ['ds/style-import', 'fix', 13, 1, { source: './hero.module.css' }],
    ],
  );
  assert.deepEqual(findings[4]?.message, {
    key: 'checkRule.styleImport',
    params: { source: '../../scss/sections/hero.scss' },
  });
  assert.deepEqual(findings[4]?.hint, { key: 'checkHint.styleImport', params: {} });
  assert.deepEqual(findings[2]?.message, {
    key: 'checkRule.foreignImport',
    params: { source: 'dayjs' },
  });
  assert.deepEqual(findings[2]?.hint, { key: 'checkHint.foreignImport', params: {} });
  assert.equal(findings[0]?.message.key, 'checkRule.notInCatalog');
});

test("a section may import icons by name from the kit's icon package, and only from it", () => {
  const text = [
    "import { SearchIcon, SendIcon } from 'lucide-react';",
    "import { Star } from 'lucide-react/icons';",
  ].join('\n');
  const rules = (iconPackage: string | null) =>
    importFindings({ file: FILE, text, components: new Set(), iconPackage }).map((finding) => [
      finding.rule,
      finding.line,
    ]);
  assert.deepEqual(rules('lucide-react'), [['ds/foreign-import', 2]]);
  assert.deepEqual(rules(null), [
    ['ds/foreign-import', 1],
    ['ds/foreign-import', 2],
  ]);
});

const SAMPLE = [
  "import { Button } from '@kit';",
  '',
  'const SAMPLE = `',
  "import { setTimeout } from 'node:timers/promises';",
  "import 'sample-setup';",
  '`;',
  '',
  'const OTHER = "x\\',
  "import dayjs from 'dayjs';",
  '";',
  '',
  '/*',
  "import { Old } from 'old-package';",
  '*/',
].join('\n');

test('a helper the kit lists is no unknown import from @kit; any other name still is', () => {
  const findings = importFindings({
    file: FILE,
    text: "import { Button, notification, ghost } from '@kit';\n",
    components: new Set(['Button']),
    helpers: new Set(['notification']),
    iconPackage: null,
  } as Parameters<typeof importFindings>[0]);
  assert.deepEqual(
    findings.map((finding) => [finding.rule, finding.message.params]),
    [['ds/not-in-catalog', { name: 'ghost' }]],
  );
});

test('an import line inside a template string or a block comment is no import of the draft', () => {
  const findings = importFindings({
    file: FILE,
    text: SAMPLE,
    components: new Set(['Button']),
    iconPackage: null,
  });
  assert.deepEqual(
    findings.map((finding) => [finding.rule, finding.line, finding.message.params]),
    [],
  );
});

test('twin: a real foreign import beside a code sample string is still reported, where it is', () => {
  const text = [SAMPLE, "import lodash from 'lodash';"].join('\n');
  const findings = importFindings({
    file: FILE,
    text,
    components: new Set(['Button']),
    iconPackage: null,
  });
  assert.deepEqual(
    findings.map((finding) => [finding.rule, finding.line, finding.message.params]),
    [['ds/foreign-import', SAMPLE.split('\n').length + 1, { source: 'lodash' }]],
  );
});

/** The sources `importFindings` reports as foreign in `text`, each with its line. */
const foreign = (text: string) =>
  importFindings({ file: FILE, text, components: new Set(), iconPackage: null }).map((finding) => [
    finding.line,
    finding.message.params.source,
  ]);

// Failed while an import line with many spaces kept the pattern busy without end.
test('every shape of an import line is read, and one full of spaces is read in time', () => {
  const text = [
    "import type { A } from 'a';",
    'import {',
    '  B,',
    "} from 'b';",
    "import * as K from 'k';",
    "import 'x';",
  ].join('\n');
  assert.deepEqual(foreign(text), [
    [1, 'a'],
    [2, 'b'],
    [5, 'k'],
    [6, 'x'],
  ]);
  const hostile = `import${' '.repeat(20_000)}x`;
  assert.deepEqual(
    inTime(() => foreign(hostile)),
    [],
  );
});

/** Each code with the names or comments `outsideImports` finds in it; in the file `FILE`. */
const OUTSIDE: [code: string, found: string[]][] = [
  ["import a from '../../data/a.ts';", []],
  ["import a from '../../../a.ts';", ['../../../a.ts']],
  ["import a from 'pkg/../../../a';", ['pkg/../../../a']],
  ["import a from '/etc/a';", ['/etc/a']],
  ["import a from 'C:/a';", ['C:/a']],
  ["import a from '//host/share/a';", ['//host/share/a']],
  [String.raw`import a from '\\\\host\\share\\a';`, [String.raw`\\\\host\\share\\a`]],
  ["import type A from '//host/a';", ['//host/a']],
  ["let a: import('//host/a').T;", ['//host/a']],
  ['const a = import(`//host/a`);', ['//host/a']],
  ['export * from "//host/a";', ['//host/a']],
  ["import a = require('//host/a');", ['//host/a']],
  ["declare module '//host/a' {}", ['//host/a']],
  ["import a from /* the data */ '//host/a';", ['//host/a']],
  ["import a from // the data\n'//host/a';", ['//host/a']],
  // Each of these makes `masked` take the line below for a comment.
  ["const slash = /[/*]/;\nimport a from '//host/a';\n/* end */", ['//host/a']],
  ['/// <reference path="//host/a.d.ts" />', ['/// <reference path="//host/a.d.ts" />']],
  ['/** @jsxImportSource //host/a */', ['@jsxImportSource //host/a']],
  ["import { Button } from '@kit';\nimport { useState } from 'react';", []],
  ["import { Row } from './Row.tsx';", []],
  ["const route = { from: '/orders' };", []],
  ["const help = 'You can import a file here';", []],
];

test('a module named outside the draft is found, however it is written', () => {
  for (const [code, found] of OUTSIDE) {
    const findings = outsideImports({ file: FILE, text: code });
    assert.deepEqual(
      findings.map((finding) => finding.message.params.source),
      found,
      code,
    );
  }
});

test('a module named outside the draft is a finding to fix at its name, and reported once', () => {
  const text = "const a = 1;\nimport a from '/a.css';\n";
  assert.deepEqual(outsideImports({ file: FILE, text }), [
    {
      check: 'ds',
      rule: 'ds/foreign-import',
      severity: 'fix',
      file: FILE,
      line: 2,
      column: 16,
      element: null,
      message: { key: 'checkRule.foreignImport', params: { source: '/a.css' } },
      hint: { key: 'checkHint.foreignImport', params: {} },
      states: [],
      widths: [],
    },
  ]);
  assert.deepEqual(foreign(text), []);
});

const entry = (id: string, tag: string, line: number): IdEntry => ({
  id,
  file: FILE,
  line,
  column: 7,
  tag,
});
const IDS = [
  entry('sections/Hero:section', 'section', 5),
  entry('sections/Hero:section/button', 'button', 9),
  entry('sections/Hero:section/input', 'input', 10),
  entry('sections/Hero:section/dialog', 'dialog', 11),
];

test('a plain control is to review when the kit has a component for it', () => {
  const findings = rawControlFindings({
    ids: IDS,
    catalog: [
      { name: 'Button', category: 'action' },
      { name: 'Link', category: 'action' },
      { name: 'Icon', category: 'display' },
    ],
  });
  assert.deepEqual(findings, [
    {
      check: 'ds',
      rule: 'ds/raw-control',
      severity: 'review',
      file: FILE,
      line: 9,
      column: 7,
      element: 'sections/Hero:section/button',
      message: {
        key: 'checkRule.rawControl',
        params: { tag: 'button', components: 'Button, Link' },
      },
      hint: { key: 'checkHint.rawControl', params: {} },
      states: [],
      widths: [],
    },
  ]);
});
