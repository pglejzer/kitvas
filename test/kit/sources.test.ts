import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Kit, ORIGINAL_PATH, parseKit } from '../../src/kit/domain/contract.ts';
import {
  componentKind,
  helperKind,
  importTargets,
  isProjectKit,
  majorVersion,
  moduleKind,
  packageOf,
  parseSourceFlag,
  runsItsSource,
  sourceIssues,
} from '../../src/kit/domain/sources.ts';
import { tinyKitJson } from '../helpers/kit/kits.ts';
import { type Json, npmKitJson, repoKitJson, webKitJson } from './helpers/project-kit.ts';

const kitOf = (raw: Json): Kit => parseKit(raw, String(raw.id));

type Raw = {
  runtime: {
    styles: { imports: string[] };
    providers: {
      import: { from: string; name?: string; default?: boolean };
      props: Record<string, string>;
      bindings: Record<string, { from: string; name: string }>;
    }[];
  };
  components: { import: { from: string } }[];
};

/** A kit made from `raw` after `change`, with the nested parts typed for editing. */
function changed(raw: Json, change: (kit: Raw) => void): Kit {
  change(raw as unknown as Raw);
  return kitOf(raw);
}

function at<T>(items: T[], index: number): T {
  const item = items[index];
  assert.ok(item !== undefined, `nothing at ${index}`);
  return item;
}

test('packageOf keeps the package name of a specifier', () => {
  assert.equal(packageOf('@mui/material/Button'), '@mui/material');
  assert.equal(packageOf('@acme/ui'), '@acme/ui');
  assert.equal(packageOf('clsx/lite'), 'clsx');
  assert.equal(packageOf('react'), 'react');
});

test('majorVersion reads the first number', () => {
  assert.equal(majorVersion('18.3.1'), 18);
  assert.equal(majorVersion('19.0.0-rc.1'), 19);
  assert.equal(majorVersion('latest'), undefined);
});

test('parseSourceFlag reads npm:<package> and repo:<folder>', () => {
  assert.deepEqual(parseSourceFlag('npm:@acme/ui'), { type: 'npm', value: '@acme/ui' });
  assert.deepEqual(parseSourceFlag('repo:src/ds'), { type: 'repo', value: 'src/ds' });
  assert.deepEqual(parseSourceFlag('repo:./src/ds/'), { type: 'repo', value: 'src/ds' });
  assert.deepEqual(parseSourceFlag('repo:src\\components\\ui'), {
    type: 'repo',
    value: 'src/components/ui',
  });
  for (const bad of [undefined, '', 'npm:', 'repo:./', 'git:x', '@acme/ui']) {
    assert.equal(parseSourceFlag(bad), undefined, String(bad));
  }
});

test('only npm and repo kits are project kits', () => {
  assert.equal(isProjectKit(kitOf(npmKitJson())), true);
  assert.equal(isProjectKit(kitOf(repoKitJson())), true);
  assert.equal(isProjectKit(kitOf(tinyKitJson())), false);
});

test('a module is a package when scoped or declared, else a file of the project', () => {
  const kit = kitOf(npmKitJson());
  assert.equal(moduleKind(kit, '@acme/ui/styles.css'), 'package');
  assert.equal(moduleKind(kit, 'react/jsx-runtime'), 'package');
  assert.equal(moduleKind(kit, 'src/theme/fonts.css'), 'project');
  // An unscoped package the kit does not declare reads as a path: runtime.packages decides.
  assert.equal(moduleKind(kit, 'clsx'), 'project');
  assert.equal(moduleKind(kit, '@/components/ui/button'), 'project');
  for (const bad of ['../outside.css', 'https://cdn.example/x.css', '/abs/x.css', 'C:/x.css']) {
    assert.equal(moduleKind(kit, bad), undefined, bad);
  }
});

test('a component imports a package in an npm kit and a project file in a repo kit', () => {
  const npm = kitOf(npmKitJson());
  assert.equal(componentKind(npm, '@acme/ui'), 'package');
  assert.equal(componentKind(npm, 'src/ds/Button'), 'package');
  assert.equal(componentKind(npm, '../x'), undefined);
  // The specifier pattern lets a subpath hold `..`; such an import could leave node_modules.
  assert.equal(componentKind(npm, '@acme/ui/../../../etc/passwd'), undefined);
  const repo = kitOf(repoKitJson());
  assert.equal(componentKind(repo, 'src/ds/Button'), 'project');
  assert.equal(componentKind(repo, '@acme/ui'), undefined);
  assert.equal(componentKind(repo, 'react-day-picker'), undefined);
  assert.equal(componentKind(kitOf(tinyKitJson()), '@kit'), undefined);
});

test('a helper of a repo kit may import a declared package, else a project file', () => {
  const repo = kitOf(repoKitJson());
  assert.equal(helperKind(repo, 'react-day-picker'), 'package');
  assert.equal(helperKind(repo, 'react-day-picker/utils'), 'package');
  assert.equal(helperKind(repo, 'src/lib/join-names'), 'project');
  assert.equal(helperKind(repo, '../x'), undefined);
  const helper = (name: string, from: string) => ({
    name,
    import: { from, name },
    kind: 'function',
    description: `The ${name}.`,
  });
  const withHelpers = kitOf({
    ...repoKitJson(),
    helpers: [helper('pickDay', 'react-day-picker'), helper('joinNames', 'src/lib/join-names')],
  });
  assert.deepEqual(
    importTargets(withHelpers)
      .filter((target) => target.at.startsWith('helpers.'))
      .map((target) => [target.label, target.kind]),
    [
      ['pickDay', 'package'],
      ['joinNames', 'project'],
    ],
  );
  // A component's own kind does not change.
  assert.equal(componentKind(repo, 'react-day-picker'), undefined);
  assert.equal(helperKind(kitOf(npmKitJson()), '@acme/ui'), 'package');
});

test('importTargets lists every import of a project kit in kit.json order', () => {
  assert.deepEqual(importTargets(kitOf(npmKitJson())), [
    {
      at: 'components.Button.import.from',
      label: 'Button',
      from: '@acme/ui',
      kind: 'package',
    },
    {
      at: 'components.DatePicker.import.from',
      label: 'DatePicker',
      from: '@acme/ui/date',
      kind: 'package',
    },
    {
      at: 'runtime.providers.0.import.from',
      label: 'AcmeProvider',
      from: '@acme/ui',
      kind: 'package',
    },
    {
      at: 'runtime.providers.0.bindings.theme.from',
      label: 'theme',
      from: 'src/theme',
      kind: 'project',
    },
    {
      at: 'runtime.styles.imports.0',
      label: 'runtime.styles.imports',
      from: '@acme/ui/styles.css',
      kind: 'package',
    },
    {
      at: 'runtime.styles.imports.1',
      label: 'runtime.styles.imports',
      from: 'src/theme/fonts.css',
      kind: 'project',
    },
  ]);
  assert.deepEqual(importTargets(kitOf(tinyKitJson())), []);
});

test('well-formed kits have no source issues', () => {
  assert.deepEqual(sourceIssues(kitOf(npmKitJson())), []);
  assert.deepEqual(sourceIssues(kitOf(repoKitJson())), []);
  assert.deepEqual(sourceIssues(kitOf(tinyKitJson())), []);
});

test('an npm kit imports packages, and generated code gets plain names only', () => {
  const kit = changed(npmKitJson(), (raw) => {
    at(raw.components, 0).import.from = 'https://cdn.example/ui.js';
    raw.runtime.styles.imports[1] = '../x.css';
    const provider = at(raw.runtime.providers, 0);
    provider.import.name = 'Acme.Provider';
    provider.props = { 'data mode': 'light' };
    provider.bindings = { theme: { from: 'src/theme', name: 'the-theme' } };
  });
  assert.deepEqual(sourceIssues(kit), [
    {
      path: 'runtime.providers.0.import.name',
      key: 'kitIssue.nameInvalid',
      params: { name: 'Acme.Provider' },
    },
    {
      path: 'runtime.providers.0.props.data mode',
      key: 'kitIssue.nameInvalid',
      params: { name: 'data mode' },
    },
    {
      path: 'runtime.providers.0.bindings.theme.name',
      key: 'kitIssue.nameInvalid',
      params: { name: 'the-theme' },
    },
    {
      path: 'components.Button.import.from',
      key: 'kitIssue.importNotPackage',
      params: { component: 'Button', from: 'https://cdn.example/ui.js' },
    },
    {
      path: 'runtime.styles.imports.1',
      key: 'kitIssue.importNotPackage',
      params: { component: 'runtime.styles.imports', from: '../x.css' },
    },
  ]);
});

test('a provider’s props per theme are imported and named as its own are', () => {
  const json = npmKitJson();
  (json.tokens as Record<string, unknown>).themes = {
    default: 'light',
    list: [
      { id: 'light', label: 'Light' },
      { id: 'dark', label: 'Dark' },
    ],
  };
  const kit = changed(json, (raw) => {
    const provider = at(raw.runtime.providers, 0) as Raw['runtime']['providers'][number] & {
      themes: Record<string, unknown>;
    };
    provider.themes = {
      dark: {
        props: { 'data mode': 'dark' },
        bindings: { theme: { from: '.kitvas/kits/acme/theme.ts', name: 'dark-theme' } },
      },
    };
  });
  assert.deepEqual(
    importTargets(kit).find((target) => target.at.includes('.themes.')),
    {
      at: 'runtime.providers.0.themes.dark.bindings.theme.from',
      label: 'dark-theme',
      from: '.kitvas/kits/acme/theme.ts',
      kind: 'project',
    },
  );
  assert.deepEqual(sourceIssues(kit), [
    {
      path: 'runtime.providers.0.themes.dark.props.data mode',
      key: 'kitIssue.nameInvalid',
      params: { name: 'data mode' },
    },
    {
      path: 'runtime.providers.0.themes.dark.bindings.theme.name',
      key: 'kitIssue.nameInvalid',
      params: { name: 'dark-theme' },
    },
  ]);
});

test('a default provider import is not checked by name', () => {
  const kit = changed(npmKitJson(), (raw) => {
    at(raw.runtime.providers, 0).import = { from: '@acme/ui', name: 'not used', default: true };
  });
  assert.deepEqual(sourceIssues(kit), []);
});

test('a repo kit imports its components from paths inside the project', () => {
  const kit = changed(repoKitJson(), (raw) => {
    at(raw.components, 0).import.from = '@acme/ui';
    at(raw.components, 1).import.from = 'src/../../etc/card';
  });
  assert.deepEqual(sourceIssues(kit), [
    {
      path: 'components.Button.import.from',
      key: 'kitIssue.importNotProjectPath',
      params: { component: 'Button', from: '@acme/ui' },
    },
    {
      path: 'components.Card.import.from',
      key: 'kitIssue.importNotProjectPath',
      params: { component: 'Card', from: 'src/../../etc/card' },
    },
  ]);
});

/** The web kit with its source changed to `code`, for the rules of that source. */
const codeKitJson = (): Json => ({
  ...webKitJson(),
  source: { type: 'code', path: 'src/app/ui' },
});

type RawComponent = { project?: unknown; examples: { original?: string; around?: unknown }[] };

const componentsOf = (raw: Json): RawComponent[] => raw.components as RawComponent[];

test('a code source keeps its path, styles and urls', () => {
  assert.deepEqual(kitOf(codeKitJson()).source, {
    type: 'code',
    path: 'src/app/ui',
    styles: [],
    urls: [],
  });
  for (const path of ['src/../ui', '../ui', 'node_modules/ui', 'src/node_modules/ui']) {
    assert.throws(() => kitOf({ ...codeKitJson(), source: { type: 'code', path } }), path);
  }
});

test('a code source may say what the app has around every component', () => {
  const withShell = (shell: Json): Json => ({
    ...codeKitJson(),
    source: { type: 'code', path: 'src/app/ui', shell },
  });
  const source = kitOf(
    withShell({ html: { 'data-theme': 'light' }, wrappers: [{ attributes: { id: 'app' } }] }),
  ).source;
  assert.deepEqual(source.type === 'code' ? source.shell : undefined, {
    html: { 'data-theme': 'light' },
    body: {},
    wrappers: [{ tag: 'div', attributes: { id: 'app' } }],
  });
  assert.doesNotThrow(() => kitOf(withShell({ wrappers: [{ tag: 'acme-shell' }] })));

  const wrappers = (count: number): Json[] => Array.from({ length: count }, () => ({}));
  const refused: [string, Json][] = [
    ['a handler on html', { html: { onload: 'go()' } }],
    ['a handler on body, in capitals', { body: { ONCLICK: 'go()' } }],
    ['a handler on a wrapper', { wrappers: [{ attributes: { onclick: 'go()' } }] }],
    ['a script as a wrapper', { wrappers: [{ tag: 'script' }] }],
    ['a style as a wrapper', { wrappers: [{ tag: 'style' }] }],
    ['an iframe as a wrapper', { wrappers: [{ tag: 'iframe' }] }],
    ['seven wrappers', { wrappers: wrappers(7) }],
    ['an unknown part', { head: {} }],
  ];
  for (const [name, shell] of refused) assert.throws(() => kitOf(withShell(shell)), name);
  assert.doesNotThrow(() => kitOf(withShell({ wrappers: wrappers(6) })));
});

test('project, original and around are refused outside a code kit', () => {
  const raw = webKitJson();
  at(componentsOf(raw), 0).project = { files: ['src/button.js'] };
  assert.deepEqual(sourceIssues(kitOf(raw)), [
    {
      path: 'components.Button.project',
      key: 'kitIssue.onlyCodeKit',
      params: { component: 'Button', field: 'project' },
    },
  ]);

  const withOriginal = webKitJson();
  at(at(componentsOf(withOriginal), 0).examples, 0).original = 'originals/Button.1.html';
  at(at(componentsOf(withOriginal), 0).examples, 0).around = [{ attributes: { class: 'page' } }];
  assert.deepEqual(sourceIssues(kitOf(withOriginal)), [
    {
      path: 'components.Button.examples.0.original',
      key: 'kitIssue.onlyCodeKit',
      params: { component: 'Button', field: 'original' },
    },
    {
      path: 'components.Button.examples.0.around',
      key: 'kitIssue.onlyCodeKit',
      params: { component: 'Button', field: 'around' },
    },
  ]);

  const code = codeKitJson();
  at(componentsOf(code), 0).project = { files: ['src/button.js'] };
  at(at(componentsOf(code), 0).examples, 0).original = 'originals/Button.1.html';
  assert.deepEqual(sourceIssues(kitOf(code)), []);
});

test('project names files or a package, never both', () => {
  const issuesOf = (project: unknown): unknown[] => {
    const raw = codeKitJson();
    at(componentsOf(raw), 0).project = project;
    return sourceIssues(kitOf(raw));
  };
  const one = {
    path: 'components.Button.project',
    key: 'kitIssue.originOneOf',
    params: { component: 'Button' },
  };
  assert.deepEqual(issuesOf({ files: ['src/button.js'], package: '@acme/ui' }), [one]);
  assert.deepEqual(issuesOf({ name: 'app-button' }), [one]);
  assert.deepEqual(issuesOf({ files: ['src/button.js'] }), []);
  assert.deepEqual(issuesOf({ package: '@acme/ui', name: 'Button' }), []);
});

test("an original's path", () => {
  assert.equal(ORIGINAL_PATH.test('originals/Button.1.html'), true);
  assert.equal(ORIGINAL_PATH.test('originals/Card_x-y.12.html'), true);
  for (const bad of ['originals/../x.html', 'originals/Button.html', 'originals/Button.0.html']) {
    assert.equal(ORIGINAL_PATH.test(bad), false, bad);
  }
  const raw = codeKitJson();
  at(at(componentsOf(raw), 0).examples, 0).original = 'originals/../x.html';
  assert.throws(() => kitOf(raw));
});

test('a kit runs its source when its components are the source itself', () => {
  const code = webKitJson() as Json & {
    runtime: { packages: { name: string; version: string }[] };
  };
  code.source = { type: 'code', package: '@acme/ui', styles: [], urls: [] };
  assert.equal(runsItsSource(kitOf(npmKitJson())), true);
  assert.equal(runsItsSource(kitOf(repoKitJson())), true);
  assert.equal(runsItsSource(kitOf(code)), false, 'its components are written from the package');
  code.runtime.packages.push({ name: '@acme/ui', version: '1.0.0' });
  assert.equal(runsItsSource(kitOf(code)), true);
  assert.equal(runsItsSource(kitOf(webKitJson())), false);
  assert.equal(runsItsSource(kitOf(codeKitJson())), false, 'an agent writes its components');
  const runs = { ...codeKitJson(), source: { type: 'code', path: 'src/app/ui', runs: 'vue' } };
  assert.equal(runsItsSource(kitOf(runs)), true);
});

test('code:<folder> is a source flag', () => {
  assert.deepEqual(parseSourceFlag('code:.\\src\\app\\ui\\'), {
    type: 'code',
    value: 'src/app/ui',
  });
  assert.equal(parseSourceFlag('code:'), undefined);
  assert.equal(parseSourceFlag('code:./'), undefined);
});

test('code:npm: names a package', () => {
  assert.deepEqual(parseSourceFlag('code:npm:@acme/ng'), {
    type: 'code',
    value: '@acme/ng',
    package: true,
  });
  // A package name is kept as written, as after npm:.
  assert.deepEqual(parseSourceFlag(' code:npm: @acme/ng/core '), {
    type: 'code',
    value: '@acme/ng/core',
    package: true,
  });
  assert.equal(parseSourceFlag('code:npm:'), undefined);
  // A folder of the project is still a folder, whatever its name.
  assert.deepEqual(parseSourceFlag('code:src/npm'), { type: 'code', value: 'src/npm' });
});

test('a package code kit imports its own files and has no source issue', () => {
  const kit = kitOf({
    ...webKitJson(),
    source: { type: 'code', package: '@acme/ng', version: '3.1.0' },
  });
  assert.deepEqual(kit.source, {
    type: 'code',
    package: '@acme/ng',
    version: '3.1.0',
    styles: [],
    urls: [],
  });
  assert.deepEqual(sourceIssues(kit), []);
  assert.equal(componentKind(kit, 'components/Button'), 'kit');
});

test('a code kit may import a project style file, and nothing else of the project', () => {
  const raw = codeKitJson();
  const runtime = raw.runtime as { styles: { imports: string[] }; providers?: unknown };
  runtime.styles.imports = ['src/styles/icons.css'];
  const kit = kitOf(raw);
  assert.deepEqual(
    importTargets(kit)
      .filter((target) => target.at.startsWith('runtime.styles'))
      .map((target) => [target.at, target.kind]),
    [['runtime.styles.imports.0', 'project']],
  );
  assert.deepEqual(sourceIssues(kit), []);

  runtime.providers = [{ import: { from: 'src/theme', name: 'T' } }];
  assert.deepEqual(sourceIssues(kitOf(raw)), [
    {
      path: 'runtime.providers.0.import.from',
      key: 'kitIssue.importNotKitPath',
      params: { component: 'T', from: 'src/theme' },
    },
  ]);
  // A web kit still names no project path in a style import.
  const web = webKitJson();
  (web.runtime as { styles: { imports: string[] } }).styles.imports = ['src/styles/icons.css'];
  assert.equal(sourceIssues(kitOf(web)).length, 1);
});

const COMPILED_SOURCE: Json = { type: 'code', package: '@acme/ng', version: '3.1.0' };

/** The web kit with this source and these style imports. */
function withStyles(imports: string[], source: Json = COMPILED_SOURCE): Kit {
  const raw: Json = { ...webKitJson(), source };
  (raw.runtime as { styles: { imports: string[] } }).styles.imports = imports;
  return kitOf(raw);
}

test('a compiled kit may import a style file of its own package, by its path in node_modules', () => {
  const kit = withStyles(['node_modules/@acme/ng/prebuilt/indigo.css', 'components/base.css']);
  // A file of the project, as `source.styles` names it: the copies take it from the same place.
  assert.deepEqual(
    importTargets(kit)
      .filter((target) => target.at.startsWith('runtime.styles'))
      .map((target) => [target.at, target.kind]),
    [
      ['runtime.styles.imports.0', 'project'],
      ['runtime.styles.imports.1', 'kit'],
    ],
  );
  assert.deepEqual(sourceIssues(kit), []);
  const unscoped = { type: 'code', package: 'acme-ng', version: '1.0.0' };
  assert.deepEqual(sourceIssues(withStyles(['node_modules/acme-ng/theme.css'], unscoped)), []);
});

/** The one issue of a written kit whose first style import fits none of its rules. */
const notKitPath = (from: string) => [
  {
    path: 'runtime.styles.imports.0',
    key: 'kitIssue.importNotKitPath',
    params: { component: 'runtime.styles.imports', from },
  },
];

test('any other node_modules path in a style import stays refused, in every written kit', () => {
  for (const from of [
    // Another package's file, and one whose name only starts with the kit's package.
    'node_modules/@acme/other/theme.css',
    'node_modules/@acme/ng-extra/theme.css',
    // Out of the package, or above the project.
    'node_modules/@acme/ng/../other/theme.css',
    '../node_modules/@acme/ng/theme.css',
    'node_modules\\@acme\\ng\\theme.css',
    // No style file.
    'node_modules/@acme/ng/index.js',
  ]) {
    assert.deepEqual(sourceIssues(withStyles([from])), notKitPath(from), from);
  }
  const own = 'node_modules/@acme/ng/prebuilt/indigo.css';
  // A code kit written from a folder of the project has no package of its own.
  const folder = withStyles([own], { type: 'code', path: 'src/app/ui' });
  assert.deepEqual(sourceIssues(folder), notKitPath(own));
  // Nor has a written kit of any other source.
  const web = withStyles([own], { type: 'web', urls: ['https://example.com/'] });
  assert.deepEqual(sourceIssues(web), notKitPath(own));
});
