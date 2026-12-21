// How often the type reader asks the checker, a process of its own: each question costs a round trip.

import assert from 'node:assert/strict';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const FIXTURES = join(PLUGIN_ROOT, 'test', 'fixtures', 'compile', 'react');

type Params = Record<string, unknown> | null;
type Client = { apiRequest(method: string, params: Params): unknown };
type Api = { client: Client; updateSnapshot(params: unknown): unknown };

/** Every question sent, with what it names; a question about a list is one about each. */
const asked: { method: string; about: string }[] = [];

const { API } = await loadDep<{ API: { prototype: Api } }>('typescript/unstable/sync', [
  PLUGIN_ROOT,
]);
const { updateSnapshot } = API.prototype;
const counted = new WeakSet<Client>();
API.prototype.updateSnapshot = function (this: Api, request) {
  const { client } = this;
  if (!counted.has(client)) {
    counted.add(client);
    const send = client.apiRequest.bind(client);
    client.apiRequest = (method, sent) => {
      const params: Record<string, unknown> = sent ?? {};
      const list: unknown[] = Array.isArray(params.symbols) ? params.symbols : [params.symbols];
      for (const symbols of list) {
        asked.push({ method, about: JSON.stringify([method, { ...params, symbols }]) });
      }
      return send(method, sent);
    };
  }
  return updateSnapshot.call(this, request);
};

/** The questions one read of a package asks more than once, by method. */
async function askedAgain(name: string): Promise<Record<string, number>> {
  const project = tempDir('kitvas-types-calls-');
  cpSync(join(FIXTURES, name), join(project, 'node_modules', name), { recursive: true });
  asked.length = 0;
  const read = await createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project)({
    kind: 'npm',
    modules: [name],
  });
  assert.ok(read.exports.length > 0);
  assert.ok(asked.length > 0);
  const seen = new Set<string>();
  const again: Record<string, number> = {};
  for (const { method, about } of asked) {
    if (seen.has(about)) again[method] = (again[method] ?? 0) + 1;
    seen.add(about);
  }
  return again;
}

test('a package with generic components is read with no question asked twice of one program', async () => {
  assert.deepEqual(await askedAgain('values-ui'), {});
});

test('a package of unions, statics and shared props is read with no question asked twice', async () => {
  assert.deepEqual(await askedAgain('shapes-ui'), {});
});
