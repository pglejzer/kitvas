// When a sharing may start, and which command installs the tunnel's program.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commandFor, startNeeds } from '../../../../client/studio/share/notice-model.ts';
import type { ToolView } from '../../../../src/shared/values/share.ts';

const TOOL: ToolView = {
  found: { path: '/usr/bin/tool', version: '1.2.3' },
  system: 'windows',
  commands: [{ system: 'windows', command: 'install-it' }],
  downloads: 'https://example.invalid/downloads',
};

test('Start needs the tool found first, then the tick', () => {
  assert.equal(startNeeds(undefined, true), 'tool.needed');
  assert.equal(startNeeds({ ...TOOL, found: null }, false), 'tool.needed');
  assert.equal(startNeeds(TOOL, false), 'confirm.needed');
  assert.equal(startNeeds(TOOL, true), undefined);
});

test('the install command is the one of the system, none for a system with no command', () => {
  assert.equal(commandFor(TOOL, 'windows'), 'install-it');
  assert.equal(commandFor(TOOL, 'linux'), undefined);
});
