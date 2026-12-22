import assert from 'node:assert/strict';
import { test } from 'node:test';
import { studiosFinder } from '../../../hooks/tunnel/studio.ts';
import { studioFiles } from '../../../src/studio/run/state-file.ts';
import { fakeSession, HOME, PROJECT, TOKEN } from '../fake-session.ts';

const filesIn = (folder: string, project = PROJECT) => studioFiles(folder, project);
const slashes = (path: string): string => path.replaceAll('\\', '/');
const stateIn = (folder: string, project?: string): string =>
  slashes(filesIn(folder, project).state);
const keyIn = (path: string): string => path.slice(path.lastIndexOf('/') + 1, -'.json'.length);
const STATE = JSON.stringify({ port: 4100, framePort: 4101, token: TOKEN });
const FOUND = { key: keyIn(stateIn('/any')), port: 4100, token: TOKEN };
const find = (files: Record<string, string>, env?: Record<string, string>) =>
  studiosFinder(fakeSession({ files, ...(env && { env }) }).$)();

test('the studios are found in the folder of the environment, of the pointer, then of the home', async () => {
  const pointer = { [`${HOME}/.kitvas/data-dir`]: '/pointed\n' };
  assert.deepEqual(
    await find({ ...pointer, [stateIn('/named')]: STATE }, { HOME, KITVAS_DATA_DIR: '/named' }),
    [FOUND],
  );
  assert.deepEqual(await find({ ...pointer, [stateIn('/pointed')]: STATE }), [FOUND]);
  assert.deepEqual(await find({ [stateIn(`${HOME}/.kitvas/data`)]: STATE }), [FOUND]);
  assert.deepEqual(
    await find(
      { [stateIn('/users/ada/.kitvas/data')]: STATE },
      { USERPROFILE: '/users/ada', HOME },
    ),
    [FOUND],
  );
});

test('every running studio is found under the name of its state file', async () => {
  const data = `${HOME}/.kitvas/data`;
  const other = stateIn(data, '/work/blog');
  const found = await find({
    [stateIn(data)]: STATE,
    [other]: JSON.stringify({ port: 4200, token: TOKEN }),
  });
  assert.deepEqual(found, [FOUND, { key: keyIn(other), port: 4200, token: TOKEN }]);
});

test('a missing folder, a file that is gone and one that is not whole are no studio', async () => {
  const data = `${HOME}/.kitvas/data`;
  assert.deepEqual(await find({}), []);
  assert.deepEqual(await find({ [stateIn(data)]: '{"port":' }), []);
  const session = fakeSession({ files: { [stateIn(data)]: STATE } });
  session.$.fs.read = async () => {
    throw new Error('ENOENT');
  };
  assert.deepEqual(await studiosFinder(session.$)(), []);
});

test('the other files of the folder are not read', async () => {
  const files = filesIn(`${HOME}/.kitvas/data`);
  const session = fakeSession({
    files: {
      [slashes(files.ports)]: STATE,
      [slashes(files.secret)]: STATE,
      [slashes(files.log)]: STATE,
    },
  });
  assert.deepEqual(await studiosFinder(session.$)(), []);
  assert.deepEqual(session.reads, [`${HOME}/.kitvas/data-dir`]);
});

test('a pointer written after the session started is read at the next look', async () => {
  const files: Record<string, string> = {};
  const look = studiosFinder(fakeSession({ files }).$);
  assert.deepEqual(await look(), []);
  files[`${HOME}/.kitvas/data-dir`] = '/late';
  files[stateIn('/late')] = STATE;
  assert.deepEqual(await look(), [FOUND]);
});
