import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createNote,
  LOST_MS,
  type NoteWord,
  PRESSED_MS,
} from '../../../../client/studio/guest/note.ts';
import { fakeClock } from '../../../helpers/studio/fake-clock.ts';

function setup() {
  const clock = fakeClock();
  const said: (NoteWord | null)[] = [];
  const note = createNote({ after: clock.after, show: (word) => said.push(word) });
  return { clock, said, note };
}

test('a break says it is connecting, after a minute that the sharing may be over, until it is back', () => {
  const { clock, said, note } = setup();
  note.health('open');
  assert.deepEqual(said, [], 'the first connection says nothing');
  note.health('lost');
  clock.advance(LOST_MS - 1);
  assert.deepEqual(said, ['again']);
  clock.advance(1);
  assert.deepEqual(said, ['again', 'lost']);
  note.health('open');
  assert.deepEqual(said, ['again', 'lost', null]);
});

test('a connection back within the minute never says the sharing may be over', () => {
  const { clock, said, note } = setup();
  note.health('lost');
  note.health('open');
  clock.advance(LOST_MS);
  assert.deepEqual(said, ['again', null]);
});

test('a press on a link says its sentence for a moment, and never over the end', () => {
  const { clock, said, note } = setup();
  note.pressed();
  assert.deepEqual(said, ['notShared']);
  clock.advance(PRESSED_MS);
  assert.deepEqual(said, ['notShared', null]);
  note.end('over');
  note.pressed();
  clock.advance(LOST_MS);
  assert.deepEqual(said, ['notShared', null, 'over']);
});

test('leaving during a break ends the wait for the connection', () => {
  const { clock, said, note } = setup();
  note.health('lost');
  note.end('left');
  clock.advance(LOST_MS);
  assert.deepEqual(said, ['again', 'left']);
});
