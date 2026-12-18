import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type PlayedScene, sceneFindings } from '../../../src/checks/index.ts';

const FILE = 'src/tsx/sections/Stage.tsx';
const played = (over: Partial<PlayedScene> = {}): PlayedScene => ({
  label: 'The oven',
  width: 1280,
  moved: true,
  calmMoved: false,
  fps: 60,
  ...over,
});

test('a scene that moves, keeps up and calms gives nothing', () => {
  assert.deepEqual(sceneFindings(FILE, [played()]), []);
});

test('a scene whose two pictures are the same is still, filed on the section with its label', () => {
  const [found, ...rest] = sceneFindings(FILE, [played({ moved: false })]);
  assert.equal(rest.length, 0);
  assert.equal(found?.rule, 'ui/scene-still');
  assert.equal(found?.severity, 'review');
  assert.equal(found?.file, FILE);
  assert.equal(found?.line, 0);
  assert.deepEqual(found?.message, {
    key: 'checkRule.uiSceneStill',
    params: { scene: 'The oven' },
  });
  assert.deepEqual(found?.widths, [1280]);
});

test('a scene under 30 frames a second is slow, and 30 is not', () => {
  const [found] = sceneFindings(FILE, [played({ fps: 29 })]);
  assert.equal(found?.rule, 'ui/scene-slow');
  assert.deepEqual(found?.message.params, { scene: 'The oven', fps: 29 });
  assert.deepEqual(sceneFindings(FILE, [played({ fps: 30 })]), []);
});

test('a scene that stands still is only still, never slow', () => {
  const found = sceneFindings(FILE, [played({ moved: false, fps: 3 })]);
  assert.deepEqual(
    found.map((one) => one.rule),
    ['ui/scene-still'],
  );
});

test('a scene that moves with reduced motion on breaks the motion rule', () => {
  const [found] = sceneFindings(FILE, [played({ calmMoved: true })]);
  assert.equal(found?.rule, 'a11y/scene-motion');
  assert.equal(found?.check, 'a11y');
  assert.equal(found?.severity, 'review');
});

test('each scene and width is judged on its own', () => {
  const found = sceneFindings(FILE, [
    played({ label: 'One', width: 390, moved: false }),
    played({ label: 'Two', width: 1280, fps: 10 }),
  ]);
  assert.deepEqual(
    found.map((one) => [one.rule, one.message.params.scene, one.widths[0]]),
    [
      ['ui/scene-still', 'One', 390],
      ['ui/scene-slow', 'Two', 1280],
    ],
  );
});
