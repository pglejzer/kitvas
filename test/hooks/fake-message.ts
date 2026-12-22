// One message of the editor as the studio hands it over, and the files of a session that hears it.

import { studioFiles } from '../../src/studio/run/state-file.ts';
import { HOME, PROJECT, TOKEN } from './fake-session.ts';

export const ID = '0b0a7c52-5a52-4b53-9a55-0d8d2f0f4c11';
export const OTHER_ID = '6f1c2d9e-8b43-4a17-b0c5-93de5a7a0b22';

export const stateOf = (project: string): string =>
  studioFiles(`${HOME}/.kitvas/data`, project).state.replaceAll('\\', '/');
export const state = (port: number, token: string): string => JSON.stringify({ port, token });

export const FILES = {
  [stateOf(PROJECT)]: state(4100, TOKEN),
  '/plugin/reference/editor-agent.md': 'The rules of the editor agent.',
  '/plugin/reference/editor-team.md': 'The rules of a team.',
};

export const CONTEXT = {
  slug: 'orders',
  format: 'scss',
  request: {
    id: ID,
    kind: 'say',
    text: 'Make the export button calmer and move it to the right side',
    ai: { model: 'sonnet', effort: 'high' },
    context: { width: 1280, state: null, option: null },
    stale: false,
    team: false,
    parts: [],
  },
  elements: [
    {
      id: 'sections/Head:header/Button',
      file: 'tsx/sections/Head.tsx',
      tag: 'Button',
      text: 'Export',
    },
  ],
  ops: [],
  sources: [{ file: 'tsx/sections/Head.tsx', text: '<Button>Export</Button>' }],
  outline: '',
  catalog: [],
  decisions: '',
  locked: [],
  images: [],
  talk: [],
  flows: [],
  screens: [],
};

export const messageOf = (id: string) => ({
  held: false,
  request: { request: { id } },
  stopped: [],
});
export const MESSAGE = messageOf(ID);
export const stopOf = (id: string) => ({ held: false, request: null, stopped: [id] });
export const ROUTES = { [`GET /api/v1/requests/${ID}`]: { ok: true, body: CONTEXT } };
