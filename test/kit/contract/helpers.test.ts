// Helpers of a kit: what a system's components need in use and is not a component (a function, a
// hook, another library's part, a value). They reach a draft through `@kit`, like the components.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  generatedEntry,
  type Kit,
  kitIssues,
  type LoadedKit,
  type ProjectFiles,
  parseKit,
  projectIssues,
} from '../../../src/kit/index.ts';
import { tinyKitJson } from '../../helpers/kit/kits.ts';
import { type Json, npmKitJson, repoKitJson } from '../helpers/project-kit.ts';

const HEADER =
  '// Written by kitvas from kit.json; do not edit. "kitvas kit verify" writes it again.';

/** The npm kit's entry up to its helpers: the header, two style imports and two components. */
const NPM_ENTRY = [
  HEADER,
  'import "@acme/ui/styles.css";',
  'import "../../../../src/theme/fonts.css";',
  'export { Button } from "@acme/ui";',
  'export { default as DatePicker } from "@acme/ui/date";',
];

type HelperImport = { from: string; name?: string; default?: boolean };

const helper = (name: string, from: HelperImport, kind = 'function'): Json => ({
  name,
  import: from,
  kind,
  description: `${name} of the test kit.`,
});

const kitOf = (raw: Json): Kit => parseKit(raw, String(raw.id));

const loadedOf = (raw: Json): LoadedKit => ({
  kit: kitOf(raw),
  dir: 'kit',
  tokens: [],
  issues: [],
  hash: 'hash',
  project: 'project',
  workspace: 'project',
  cssVarMap: {},
  additions: [],
  additionsDir: undefined,
  entry: 'kit/generated/kit.ts',
  themes: { default: 'default', list: [] },
  themeTokens: {},
  projectThemes: [],
  addedTokens: [],
  swaps: {},
});

/** The npm kit's project: its theme files, `@acme/ui` and React, and the packages named here. */
function npmDisk(packages: Record<string, string> = {}): ProjectFiles {
  const paths = new Set(['src/theme', 'src/theme/fonts.css']);
  const installed: Record<string, string> = {
    '@acme/ui': '1.2.0',
    react: '19.3.1',
    ...packages,
  };
  return {
    exists: (relPath) => paths.has(relPath),
    realInside: (relPath) => paths.has(relPath),
    packageVersion: (name) => installed[name],
  };
}

/** The tiny kit's Button with one example that names `imports`. */
function buttonExample(raw: Json, code: string, imports: string[]): void {
  const [button] = raw.components as { examples?: unknown[] }[];
  assert.ok(button);
  button.examples = [{ title: 'Label', code, imports }];
}

test('a helper is re-exported by the generated entry under its name', () => {
  const npm = npmKitJson();
  npm.helpers = [
    helper('notify', { from: '@acme/ui', name: 'notify' }),
    helper('useAcmeForm', { from: '@acme/ui/form', name: 'useForm' }, 'hook'),
    // An import that fits no shape of the kit's source is left out, as a component's is.
    helper('loose', { from: 'https://cdn.example/loose.js', name: 'loose' }),
  ];
  assert.deepEqual(generatedEntry(kitOf(npm)), {
    text: [
      ...NPM_ENTRY,
      'export { notify } from "@acme/ui";',
      'export { useForm as useAcmeForm } from "@acme/ui/form";',
      '',
    ].join('\n'),
    // Only components have lines: a helper is no component of the catalog.
    lines: { Button: 4, DatePicker: 5 },
  });

  // A project path is made relative to `generated/`, as a component's is.
  const repo = repoKitJson();
  repo.helpers = [helper('formatMoney', { from: 'src/lib/money', name: 'formatMoney' })];
  const last = generatedEntry(kitOf(repo)).text.split('\n').slice(-3);
  assert.deepEqual(last, [
    'export { DsCard as Card } from "../../../../src/ds/card";',
    'export { formatMoney } from "../../../../src/lib/money";',
    '',
  ]);
});

test('a default import becomes `default as`', () => {
  const raw = npmKitJson();
  raw.helpers = [
    helper('dateOf', { from: '@acme/dates', default: true }),
    helper('BarSeries', { from: '@acme/charts/bar', default: true }, 'component'),
  ];
  assert.equal(
    generatedEntry(kitOf(raw)).text,
    [
      ...NPM_ENTRY,
      'export { default as dateOf } from "@acme/dates";',
      'export { default as BarSeries } from "@acme/charts/bar";',
      '',
    ].join('\n'),
  );
});

test('a helper named like a component is an issue', () => {
  const raw = tinyKitJson();
  raw.helpers = [
    helper('Button', { from: '@kit', name: 'Button' }, 'component'),
    helper('formatLabel', { from: '@kit', name: 'formatLabel' }),
    helper('formatLabel', { from: '@kit', name: 'formatTitle' }),
  ];
  // Two helpers of one name are the same issue: the second is named.
  assert.deepEqual(kitIssues(parseKit(raw, 'tiny')), [
    { path: 'helpers.Button', key: 'kitIssue.helperName', params: { name: 'Button' } },
    { path: 'helpers.formatLabel', key: 'kitIssue.helperName', params: { name: 'formatLabel' } },
  ]);

  // The entry exports neither name twice: the component and the first helper of a name stay.
  const npm = npmKitJson();
  npm.helpers = [
    helper('Button', { from: '@acme/other', name: 'Button' }, 'component'),
    helper('notify', { from: '@acme/ui', name: 'notify' }),
    helper('notify', { from: '@acme/toast', name: 'notify' }),
  ];
  assert.equal(
    generatedEntry(kitOf(npm)).text,
    [...NPM_ENTRY, 'export { notify } from "@acme/ui";', ''].join('\n'),
  );
});

test('a helper from a package the project lacks is a project issue', () => {
  const raw = npmKitJson();
  raw.helpers = [
    helper('notify', { from: '@acme/ui', name: 'notify' }),
    helper('toast', { from: '@acme/toast', name: 'toast' }),
  ];
  assert.deepEqual(projectIssues(npmDisk(), loadedOf(raw)), [
    {
      path: 'helpers.toast.import.from',
      key: 'kitIssue.packageMissing',
      params: { name: '@acme/toast' },
    },
  ]);
  // Twin: once the project has it, nothing is missing.
  assert.deepEqual(projectIssues(npmDisk({ '@acme/toast': '3.0.0' }), loadedOf(raw)), []);
});

test('an example may import a helper', () => {
  const raw = tinyKitJson();
  raw.helpers = [helper('formatLabel', { from: '@kit', name: 'formatLabel' })];
  buttonExample(raw, '<Button>{formatLabel("save")}</Button>', ['Button', 'formatLabel']);
  assert.deepEqual(kitIssues(parseKit(raw, 'tiny')), []);

  // Twin: a kit without that helper does not know the name.
  delete raw.helpers;
  assert.deepEqual(kitIssues(parseKit(raw, 'tiny')), [
    {
      path: 'components.Button.examples',
      key: 'kitIssue.unknownImport',
      params: { component: 'Button', name: 'formatLabel' },
    },
  ]);
});
