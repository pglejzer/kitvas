import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kitRoot, parseKit } from '../../src/kit/domain/contract.ts';
import { sourceIssues } from '../../src/kit/domain/sources.ts';
import { KitvasError } from '../../src/shared/index.ts';
import { tinyKitJson } from '../helpers/kit/kits.ts';

function invalid(change: (raw: Record<string, unknown>) => void): string {
  const raw = tinyKitJson();
  change(raw);
  try {
    parseKit(raw, 'tiny');
  } catch (error) {
    assert.ok(error instanceof KitvasError);
    assert.equal(error.code, 'KIT_INVALID');
    assert.equal(error.params.id, 'tiny');
    return String(error.params.detail);
  }
  return assert.fail('expected KIT_INVALID');
}

test('parses the fixture and fills defaults', () => {
  const kit = parseKit(tinyKitJson(), 'tiny');
  assert.equal(kit.id, 'tiny');
  assert.equal(kit.components.length, 2);
  assert.deepEqual(kit.components[1]?.examples, []);
  assert.deepEqual(kit.components[1]?.parts, []);
  assert.equal(kit.components[0]?.deprecated, false);
  assert.deepEqual(kit.runtime.providers, []);
  assert.equal(kit.runtime.clientOnly, false);
  assert.equal(kit.runtime.styles.generated, 'none');
});

test('the root of a source is a way out of the working folder, or a folder of another drive', () => {
  for (const root of ['..', '../..', '../ds', '../../a b/ds', 'D:/work/ds']) {
    const raw = { ...tinyKitJson(), source: { type: 'repo', root, path: 'src/ui' } };
    assert.deepEqual(parseKit(raw, 'tiny').source, raw.source);
    assert.equal(kitRoot(raw), root);
  }
  for (const root of ['', '/ds', 'ds', './ds', '../a/../b', '../a\\b', '../a/']) {
    const source = { type: 'repo', root, path: 'src/ui' };
    assert.match(
      invalid((raw) => {
        raw.source = source;
      }),
      /source/,
      root,
    );
    assert.equal(kitRoot({ source }), undefined, root);
  }
  assert.equal(kitRoot(tinyKitJson()), undefined);
});

test('a component may carry unmarked: true; without it the parsed component has no such key', () => {
  const raw = tinyKitJson();
  const components = raw.components as Record<string, unknown>[];
  assert.equal('unmarked' in (parseKit(raw, 'tiny').components[0] ?? {}), false);
  const first = components[0];
  assert.ok(first);
  first.unmarked = true;
  assert.equal(parseKit(raw, 'tiny').components[0]?.unmarked, true);
});

test('an example may carry opens: true and server: true; any other value fails', () => {
  const withExample = (fields: Record<string, unknown>): Record<string, unknown> => {
    const raw = tinyKitJson();
    const first = (raw.components as Record<string, unknown>[])[0];
    assert.ok(first);
    first.examples = [{ title: 'Open', code: '<Button />', imports: ['Button'], ...fields }];
    return raw;
  };
  const example = (raw: Record<string, unknown>) =>
    parseKit(raw, 'tiny').components[0]?.examples[0];
  assert.equal(example(withExample({ opens: true }))?.opens, true);
  assert.equal(example(withExample({ server: true }))?.server, true);
  assert.equal('opens' in (example(withExample({})) ?? {}), false);
  assert.equal('server' in (example(withExample({})) ?? {}), false);
  for (const bad of [{ opens: false }, { server: 'yes' }, { opens: 1 }]) {
    assert.throws(() => parseKit(withExample(bad), 'tiny'), KitvasError);
  }
});

test('rejects unknown fields and names the place', () => {
  assert.match(
    invalid((raw) => {
      raw.extra = true;
    }),
    /extra|kit\.json/,
  );
});

test('rejects bad names, paths and frameworks', () => {
  assert.match(
    invalid((raw) => {
      const first = (raw.components as { name: string }[])[0];
      assert.ok(first);
      first.name = 'button';
    }),
    /^components\.0\.name:/,
  );
  assert.match(
    invalid((raw) => {
      (raw.runtime as { entry: string }).entry = '../outside.ts';
    }),
    /^runtime\.entry:/,
  );
  assert.match(
    invalid((raw) => {
      raw.framework = 'vue';
    }),
    /^framework:/,
  );
  assert.match(
    invalid((raw) => {
      raw.id = 'Tiny Kit';
    }),
    /^id:/,
  );
});

test('themes: ids are option values, attributes are class or data-…, and tokens.modes is gone', () => {
  const themes = {
    default: 'light',
    list: [
      { id: 'light', label: 'Light' },
      {
        id: 'dark',
        label: 'Dark',
        file: 'json/tokens.dark.json',
        attributes: { 'data-mui-color-scheme': 'dark', class: 'dark' },
      },
    ],
  };
  const raw = tinyKitJson();
  (raw.tokens as Record<string, unknown>).themes = themes;
  assert.deepEqual(parseKit(raw, 'tiny').tokens.themes, themes);

  const tokens = (json: Record<string, unknown>) => json.tokens as Record<string, unknown>;
  assert.match(
    invalid((raw) => {
      tokens(raw).modes = { theme: ['light'], default: 'light' };
    }),
    /^tokens: .*modes/,
  );
  assert.match(
    invalid((raw) => {
      tokens(raw).themes = { ...themes, list: [{ id: 'Dark', label: 'Dark' }] };
    }),
    /^tokens\.themes\.list\.0\.id:/,
  );
  assert.match(
    invalid((raw) => {
      tokens(raw).themes = {
        ...themes,
        list: [{ id: 'dark', label: 'Dark', attributes: { style: 'color: red' } }],
      };
    }),
    /^tokens\.themes\.list\.0\.attributes/,
  );
});

const codeSource = (styles: string[]) => ({
  type: 'code',
  path: 'src/components',
  styles,
  urls: [],
});

test("a code source's styles may name a package's file", () => {
  const raw = tinyKitJson();
  raw.source = codeSource(['src/styles/shell.css', 'node_modules/some-icons/font/filled.css']);
  const kit = parseKit(raw, 'tiny');
  assert.equal(kit.source.type, 'code');
  assert.deepEqual(kit.source.type === 'code' ? kit.source.styles : [], [
    'src/styles/shell.css',
    'node_modules/some-icons/font/filled.css',
  ]);
});

test('a code source still refuses a style path that leaves the project', () => {
  for (const path of ['../x.css', '/x.css', 'C:/x.css']) {
    assert.match(
      invalid((raw) => {
        raw.source = codeSource([path]);
      }),
      /^source\.styles\.0:/,
      path,
    );
  }
});

test("a component's own styles stay inside the project", () => {
  assert.match(
    invalid((raw) => {
      raw.source = codeSource([]);
      const [first] = raw.components as { project?: unknown }[];
      assert.ok(first);
      first.project = { files: ['src/button.html'], styles: ['node_modules/a/b.css'] };
    }),
    /^components\.0\.project\.styles\.0:/,
  );
});

/** The `codeSourceOneOf` issues of the tiny kit with this `code` source. */
function codeSourceIssues(source: Record<string, unknown>): unknown[] {
  const raw = tinyKitJson();
  raw.source = { type: 'code', styles: [], urls: [], ...source };
  return sourceIssues(parseKit(raw, 'tiny')).filter(
    (issue) => issue.key === 'kitIssue.codeSourceOneOf',
  );
}

const ONE_OF = { path: 'source', key: 'kitIssue.codeSourceOneOf', params: {} };

test('a code source with both path and package is an issue', () => {
  assert.deepEqual(
    codeSourceIssues({ path: 'src/components', package: '@acme/ng', version: '3.1.0' }),
    [ONE_OF],
  );
  assert.deepEqual(codeSourceIssues({}), [ONE_OF]);
  assert.deepEqual(codeSourceIssues({ path: 'src/components' }), []);
  assert.deepEqual(codeSourceIssues({ package: '@acme/ng', version: '3.1.0' }), []);
});

test('a code source has a root only beside a folder', () => {
  assert.deepEqual(codeSourceIssues({ root: '../ds', path: 'src/ui' }), []);
  const installed = { package: '@acme/ng', version: '3.1.0' };
  assert.deepEqual(codeSourceIssues({ root: '../ds', ...installed }), [ONE_OF]);
});

test('a code source runs the files of a folder only', () => {
  const issuesOf = (source: Record<string, unknown>): string[] => {
    const raw = tinyKitJson();
    raw.source = { type: 'code', runs: 'vue', ...source };
    return sourceIssues(parseKit(raw, 'tiny')).map((issue) => issue.key);
  };
  assert.ok(!issuesOf({ path: 'src/ui' }).includes('kitIssue.codeRunsFolder'));
  const installed = { package: '@acme/ng', version: '3.1.0' };
  assert.ok(issuesOf(installed).includes('kitIssue.codeRunsFolder'));
  assert.match(
    invalid((raw) => {
      raw.source = { type: 'code', path: 'src/ui', runs: 'other' };
    }),
    /^source\.runs:/,
  );
});

test('a package without its version is an issue', () => {
  assert.deepEqual(codeSourceIssues({ package: '@acme/ng' }), [ONE_OF]);
  // A version belongs to a package only.
  assert.deepEqual(codeSourceIssues({ path: 'src/components', version: '3.1.0' }), [ONE_OF]);
});

test("a code source's package is a package name", () => {
  assert.match(
    invalid((raw) => {
      raw.source = { type: 'code', package: 'Not A Package', version: '1.0.0' };
    }),
    /^source\.package:/,
  );
});

test("a style path may name a scoped package's file", () => {
  const path = 'node_modules/@some-scope/icons/font.css';
  const raw = tinyKitJson();
  (raw.runtime as { styles: { files: string[] } }).styles.files = [path];
  assert.deepEqual(parseKit(raw, 'tiny').runtime.styles.files, [path]);
  const code = tinyKitJson();
  code.source = codeSource([path]);
  const kit = parseKit(code, 'tiny');
  assert.deepEqual(kit.source.type === 'code' ? kit.source.styles : [], [path]);
});

test('a style path with a colon or a space is still refused', () => {
  for (const path of ['node_modules/@some-scope/a:b.css', 'node_modules/some icons/a.css']) {
    assert.match(
      invalid((raw) => {
        raw.source = codeSource([path]);
      }),
      /^source\.styles\.0:/,
      path,
    );
    assert.match(
      invalid((raw) => {
        (raw.runtime as { styles: { files: string[] } }).styles.files = [path];
      }),
      /^runtime\.styles\.files\.0:/,
      path,
    );
  }
});

const withImport = (imported: Record<string, unknown>) => (raw: Record<string, unknown>) => {
  const [first] = raw.components as { import: unknown }[];
  if (first) first.import = imported;
};

test('a component may be a static member of an export', () => {
  const raw = tinyKitJson();
  withImport({ from: 'fixture-ui', name: 'List', member: 'Item' })(raw);
  const kit = parseKit(raw, 'tiny');
  assert.deepEqual(kit.components[0]?.import, { from: 'fixture-ui', name: 'List', member: 'Item' });
});

test('a member import needs a name and no default, and both are identifiers', () => {
  const refused = (imported: Record<string, unknown>) =>
    assert.match(invalid(withImport(imported)), /import/);
  refused({ from: 'fixture-ui', name: 'List', member: 'Item', default: true });
  refused({ from: 'fixture-ui', name: 'List', member: 'Item-2' });
  refused({ from: 'fixture-ui', member: 'Item' });
});

test('a helper has no member import', () => {
  assert.match(
    invalid((raw) => {
      raw.helpers = [
        {
          name: 'Footer',
          kind: 'component',
          description: 'A footer.',
          import: { from: 'fixture-ui', name: 'List', member: 'Footer' },
        },
      ];
    }),
    /helpers|member/,
  );
});

test('accepts the package shape of icons and a provider', () => {
  const raw = tinyKitJson();
  raw.icons = {
    source: 'package',
    package: '@acme/icons',
    pattern: 'named-import',
    importPath: '@acme/icons/{Name}',
    searchable: true,
  };
  (raw.runtime as Record<string, unknown>).providers = [
    { import: { from: '@acme/ui', name: 'ThemeProvider' }, props: { theme: 'kitTheme' } },
    { import: { from: '@acme/ui/Reset', default: true } },
  ];
  const kit = parseKit(raw, 'tiny');
  assert.equal(kit.icons?.source, 'package');
  assert.deepEqual(kit.runtime.providers[1]?.props, {});
});
