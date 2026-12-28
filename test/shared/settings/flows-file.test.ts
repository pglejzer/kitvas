import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  type FlowsFile,
  KitvasError,
  matchRoute,
  ROUTE_PATH,
  readFlows,
  workspaceDir,
  writeFlows,
} from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const EMPTY: FlowsFile = { schemaVersion: 1, flows: [] };

test('readFlows answers an empty list for a missing or broken file', () => {
  const cwd = tempDir();
  assert.deepEqual(readFlows(cwd), EMPTY);
  mkdirSync(workspaceDir(cwd), { recursive: true });
  writeFileSync(join(workspaceDir(cwd), 'flows.json'), '{ nope');
  assert.deepEqual(readFlows(cwd), EMPTY);
  writeFileSync(
    join(workspaceDir(cwd), 'flows.json'),
    '{"schemaVersion":1,"flows":[{"id":"Bad Id"}]}',
  );
  assert.deepEqual(readFlows(cwd), EMPTY);
});

test('writeFlows then readFlows round-trips', () => {
  const cwd = tempDir();
  const file: FlowsFile = {
    schemaVersion: 1,
    flows: [
      { id: 'onboarding', name: 'Onboarding', start: { draft: 'sign-up' }, routes: [] },
      {
        id: 'checkout',
        name: 'Checkout',
        start: { draft: 'cart', state: 'empty' },
        routes: [{ path: '/orders/:id', to: { draft: 'order' } }],
      },
    ],
  };
  writeFlows(cwd, file);
  assert.deepEqual(readFlows(cwd), file);
});

// Failed: the file read as no flows, and the write deleted what it held.
test('writeFlows leaves a flows file that does not read as it is, and names it', () => {
  const cwd = tempDir();
  const file = join(workspaceDir(cwd), 'flows.json');
  mkdirSync(workspaceDir(cwd), { recursive: true });
  const flow = { id: 'shop', name: 'Shop', start: { draft: 'shop' }, routes: [], later: true };
  for (const text of ['<<<<<<< ours', JSON.stringify({ schemaVersion: 1, flows: [flow] })]) {
    writeFileSync(file, text);
    assert.throws(
      () => writeFlows(cwd, EMPTY),
      (error: unknown) =>
        error instanceof KitvasError &&
        error.code === 'FILE_UNREADABLE' &&
        error.params.file === file,
    );
    assert.equal(readFileSync(file, 'utf8'), text);
  }
});

const written = (routes?: unknown): string => {
  const cwd = tempDir();
  mkdirSync(workspaceDir(cwd), { recursive: true });
  const flow = { id: 'shop', name: 'Shop', start: { draft: 'shop' }, routes };
  writeFileSync(
    join(workspaceDir(cwd), 'flows.json'),
    JSON.stringify({ schemaVersion: 1, flows: [flow] }),
  );
  return cwd;
};

test('a flow written before routes reads with none', () => {
  assert.deepEqual(readFlows(written()).flows[0]?.routes, []);
});

test('a path stands once in a flow, and only an address is a path', () => {
  const route = (path: string) => ({ path, to: { draft: 'shop' } });
  assert.deepEqual(readFlows(written([route('/a'), route('/a')])), EMPTY);
  for (const path of ['', 'a', '//a', '/a/', '/a?x=1', '/a#b', '/:', '/a b']) {
    assert.equal(ROUTE_PATH.test(path), false, path);
  }
  for (const path of ['/', '/orders', '/orders/:id', '/sign-up/step_2']) {
    assert.equal(ROUTE_PATH.test(path), true, path);
  }
});

test('matchRoute leaves out the query and the hash, and a fixed part wins over a name', () => {
  const routes = ['/', '/orders/:id', '/orders/new', '/:area/new'].map((path) => ({
    path,
    to: { draft: 'shop' },
  }));
  const path = (href: string) => matchRoute(routes, href)?.path ?? null;
  assert.equal(path('/'), '/');
  assert.equal(path('/?tab=2#top'), '/');
  assert.equal(path('/orders/17?x=/a'), '/orders/:id');
  assert.equal(path('/orders/new'), '/orders/new');
  assert.equal(path('/people/new'), '/:area/new');
  assert.equal(path('/orders'), null);
  assert.equal(path('/orders/17/lines'), null);
  assert.equal(path('orders/17'), null);
});
