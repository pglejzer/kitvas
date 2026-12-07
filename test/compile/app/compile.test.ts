// The compile use case: the first front end that reads a package compiles it into a description,
// and its parser is loaded only then.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type AngularParser,
  type CompileInput,
  compilePackage,
  type PackageSource,
} from '../../../src/compile/index.ts';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tinySources } from '../helpers/folder-source.ts';

const angular = () => loadDep<AngularParser>('@angular/compiler', [PLUGIN_ROOT]);

const input = (): CompileInput => ({
  ...tinySources(),
  parsers: { angular },
  values: () => undefined,
});

test('a folder with no declarations gives undefined and loads no parser', async () => {
  let loaded = false;
  const files: Record<string, string> = {
    'package.json': '{ "name": "plain", "version": "1.0.0", "type": "module" }',
    'fesm2022/plain.mjs': 'class Plain {}\nexport { Plain };\n',
  };
  const plain: PackageSource = {
    name: 'plain',
    version: '1.0.0',
    list: (folder) => (folder === 'fesm2022' ? ['plain.mjs'] : []),
    read: (path) => files[path],
  };
  const parsers = {
    angular: () => {
      loaded = true;
      return angular();
    },
  };
  const compiled = await compilePackage({
    source: plain,
    bases: [],
    parsers,
    values: () => undefined,
  });
  assert.equal(compiled, undefined);
  assert.equal(loaded, false);
});

test('the fixture compiles to equal results twice', async () => {
  const first = await compilePackage(input());
  const second = await compilePackage(input());
  assert.ok(first !== undefined);
  assert.ok(first.components.length > 0);
  assert.deepEqual(second, first);
});

test("a component's selector, state and share are in the description", async () => {
  const compiled = await compilePackage(input());
  assert.ok(compiled !== undefined);
  const shown = (name: string) => {
    const found = compiled.components.find((one) => one.name === name);
    return found && { selector: found.selector, state: found.state, share: found.share };
  };
  // TinyGroupItem has nothing open. TinyBar writes its element and leaves both class bindings
  // open, and its class's own code answers both: nothing is left to write.
  assert.deepEqual(shown('TinyGroupItem'), {
    selector: 'tiny-group-item',
    state: 'done',
    share: 1,
  });
  assert.deepEqual(shown('TinyBar'), { selector: 'tiny-bar', state: 'done', share: 1 / 3 });
  // TinyTab's state is set by the tabs that hold it, not by its own code: it stays open.
  assert.equal(shown('TinyTab')?.state, 'behaviour');
});
