// A message of the talk and a tool that listens, for the tests of what a message at work does.

import type {
  Listening,
  RequestView,
} from '../../../../../../src/studio/api/requests/request-schemas.ts';

export const message = (over: Partial<RequestView> = {}): RequestView => ({
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'say',
  elements: ['sections/Hero:section/Card'],
  context: { width: null, state: null, option: null },
  text: 'Calmer',
  version: 1,
  at: '2026-12-22T10:00:00.000Z',
  status: 'taken',
  note: null,
  stale: false,
  answer: null,
  ai: { model: 'sonnet', effort: 'medium' },
  follows: null,
  images: [],
  steps: [],
  changed: false,
  decision: null,
  by: 'Tool',
  team: false,
  parts: [],
  ...over,
});

export const heard: Listening = {
  state: 'listening',
  since: '2026-12-22T10:00:00.000Z',
  tool: { name: 'Tool', picksModel: true },
};

export const nobody: Listening = { state: 'off', since: null, tool: null };
