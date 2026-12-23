import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  additionsDir,
  patternsOf,
  savePattern,
} from '../../../../src/checks/app/rework/patterns.ts';
import { writeBefore } from '../../../../src/checks/index.ts';
import { createDraft } from '../../../../src/drafts/index.ts';
import { createNodeBuildFs } from '../../../../src/render/adapters/node-build-fs.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { t } from '../../../helpers/draft/checks.ts';
import { NOW, TINY, tempDrafts } from '../../../helpers/draft/drafts.ts';
import { CARD_MODULE } from '../../../helpers/draft/module.ts';
import { tempDir } from '../../../helpers/tmp.ts';

const PAGE = 'https://example.com/shop';

/** A rework `shop` of a page with two modules, their pictures on disk, and a project folder. */
function setup(modules = [CARD_MODULE, { ...CARD_MODULE, id: 'module-2' }]) {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'shop',
    title: 'Shop',
    kit: TINY,
    now: NOW,
    kind: 'rework',
    rework: { source: 'url' },
  });
  writeBefore(store, 'shop', {
    source: {
      schemaVersion: 1,
      source: 'url',
      url: PAGE,
      files: [],
      capturedAt: NOW.toISOString(),
      widths: [390, 1280],
      measured: true,
    },
    modules,
  });
  store.writeText('shop', 'before/modules/module-1.png', 'card');
  const project = tempDir('kitvas-patterns-');
  const deps = {
    drafts: store,
    readFile: (path: string) => (existsSync(path) ? readFileSync(path) : undefined),
    writeFile: (path: string, bytes: Uint8Array) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    },
    t,
  };
  const save = (module: string, name: string) =>
    savePattern(deps, { project, slug: 'shop', module, name });
  const folder = join(project, '.kitvas', 'additions', 'tiny', 'patterns');
  const read = () => patternsOf(additionsDir(project, 'tiny'), createNodeBuildFs());
  return { store, save, folder, read };
}

const refuses = (detail: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === 'USAGE' && error.params.detail === detail;

test('a pattern keeps the picture, the measures and where it came from, and is read back', () => {
  const s = setup();
  assert.deepEqual(s.read(), []);
  const path = join(s.folder, 'product-card.json');
  assert.deepEqual(s.save('module-1', 'product-card'), { name: 'product-card', path });
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), {
    name: 'product-card',
    kind: 'repeated',
    measures: CARD_MODULE.measures,
    from: { slug: 'shop', url: PAGE },
  });
  const picture = join(s.folder, 'product-card.png');
  assert.equal(readFileSync(picture, 'utf8'), 'card');
  assert.deepEqual(s.read(), [
    { name: 'product-card', kind: 'repeated', picture, measures: CARD_MODULE.measures },
  ]);
});

test('an unknown module, a bad name and a taken name are refused, and nothing is written', () => {
  const s = setup();
  assert.throws(
    () => s.save('module-9', 'card'),
    refuses(
      t('rework.pattern.unknown', { slug: 'shop', module: 'module-9', ids: 'module-1, module-2' }),
    ),
  );
  for (const name of ['Product Card', '../card', 'card-', '']) {
    assert.throws(() => s.save('module-1', name), refuses(t('rework.pattern.badName', { name })));
  }
  assert.equal(existsSync(s.folder), false);
  s.save('module-1', 'card');
  assert.throws(
    () => s.save('module-1', 'card'),
    refuses(t('rework.pattern.exists', { name: 'card', kit: 'tiny' })),
  );
});

test('a rework with no modules says so; a module whose picture is gone is a broken draft', () => {
  assert.throws(
    () => setup([]).save('module-1', 'card'),
    refuses(t('rework.pattern.none', { slug: 'shop' })),
  );
  assert.throws(
    () => {
      const s = setup();
      rmSync(join(s.store.dir('shop'), 'before', 'modules'), { recursive: true });
      s.save('module-1', 'card');
    },
    (error) => error instanceof KitvasError && error.code === 'DRAFT_INVALID',
  );
});

test('a pattern that does not read, or that lost its picture, is left out', () => {
  const s = setup();
  s.save('module-1', 'card');
  s.save('module-1', 'panel');
  writeFileSync(join(s.folder, 'broken.json'), '{ not json');
  rmSync(join(s.folder, 'panel.png'));
  assert.deepEqual(
    s.read().map(({ name }) => name),
    ['card'],
  );
});
