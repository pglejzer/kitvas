// What a catalog page notes of what each kit component does outside its own boxes
// (`client/frame/page/react/effects.ts`), through `BrowserSession.inspect` on a real catalog of an
// invented kit. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InspectReport } from '../../../../../src/checks/ports/browser.ts';
import { NO_BROWSER } from '../../../../checks/adapters/site.ts';
import { part, partsPage } from './parts-page.ts';

const TEST_MS = 120_000;

/** An exported part of the invented kit that draws nothing and runs `body` once mounted. */
const runs = (name: string, body: string): string =>
  `export function ${name}() {\n  useEffect(() => {\n    ${body}\n  }, []);\n  return null;\n}\n`;

/**
 * Parts that act on the page and draw nothing of their own: `Mood` through an inner component the
 * kit does not export and while it renders, `Sheet` by a style element it renders, the others in an
 * effect. `Recall` draws what the page's storage holds, `Plain` a div, `Dock`, drawn by the server
 * renderer, a script.
 */
const PARTS = [
  '',
  "import { useEffect } from 'react';",
  "import { createPortal } from 'react-dom';",
  '',
  'export function Gate() {',
  '  return createPortal(null, document.body);',
  '}',
  'export function Latch() {',
  '  useEffect(() => {',
  "    const heard = () => {}; addEventListener('keydown', heard); return () => removeEventListener('keydown', heard);",
  '  }, []);',
  '  return createPortal(null, document.body);',
  '}',
  runs('Tinter', "document.head.appendChild(document.createElement('style'));"),
  runs(
    'Titler',
    "document.head.insertBefore(document.createElement('meta'), document.head.firstChild);",
  ),
  runs(
    'Inker',
    "const own = document.createElement('style'); document.head.appendChild(own); own.sheet?.insertRule('.ink { color: red }');",
  ),
  'export function Sheet() {',
  "  return createElement('style', null, '.one { color: red } .two { color: blue }');",
  '}',
  'function MoodSetter() {',
  "  document.documentElement.setAttribute('data-x', 'on');",
  '  return null;',
  '}',
  'export function Mood() {',
  '  return createElement(MoodSetter);',
  '}',
  runs('Dimmer', "document.body.classList.add('dim');"),
  runs('Keeper', "localStorage.setItem('tone', 'dark');"),
  'export function Recall() {',
  "  return createElement('p', null, localStorage.getItem('tone') ?? 'no tone');",
  '}',
  runs(
    'Listener',
    "const heard = () => {}; addEventListener('resize', heard); return () => removeEventListener('resize', heard);",
  ),
  runs(
    'Minder',
    'const minder = new MutationObserver(() => {}); minder.observe(document.body, { childList: true }); return () => minder.disconnect();',
  ),
  runs(
    'Breaker',
    "const heard = () => { throw new Error('No sail'); }; addEventListener('sail', heard); return () => removeEventListener('sail', heard);",
  ),
  runs('Seeker', "document.querySelector('[data-berth]');"),
  runs('Caller', "document.getElementById('berth');"),
  runs('Finder', "document.querySelector('#root'); document.getElementById('root');"),
  'export function Plain() {',
  "  return createElement('div', null, 'Plain');",
  '}',
  'export function Dock() {',
  `  const __html = "document.documentElement.setAttribute('data-dock', 'left'); window[Symbol('dock')] = 1;";`,
  "  return createElement('script', { dangerouslySetInnerHTML: { __html } });",
  '}',
  '',
].join('\n');

const NAMES = [
  'Tinter',
  'Titler',
  'Inker',
  'Sheet',
  'Mood',
  'Dimmer',
  'Keeper',
  'Recall',
  'Listener',
  'Minder',
  'Breaker',
  'Seeker',
  'Caller',
  'Finder',
  'Plain',
  'Gate',
  'Latch',
];

const look = partsPage(PARTS, [
  ...NAMES.map((name) => part(name, { code: `<${name} />`, imports: [name] })),
  part('Dock', { code: '<Dock />', imports: ['Dock'], server: true }),
  part('Pair', { code: '<><Breaker /><Minder /></>', imports: ['Breaker', 'Minder'] }),
]);

/** The effects of a report, each name's in alphabetical order. */
const effectsOf = (report: InspectReport | undefined) =>
  Object.fromEntries(
    Object.entries(report?.effects ?? {}).map(([name, notes]) => [name, [...notes].sort()]),
  );

test('a node put under head is noted by its tag, appended or inserted', {
  timeout: TEST_MS,
}, async (t) => {
  const tinter = await look('Tinter.1');
  if (tinter === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(tinter), { Tinter: ['head:style'] });
  assert.deepEqual(effectsOf(await look('Titler.1')), { Titler: ['head:meta'] });
});

test('style rules are counted, in a style element a component renders or inserted by its code', {
  timeout: TEST_MS,
}, async (t) => {
  const sheet = await look('Sheet.1');
  if (sheet === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(sheet), { Sheet: ['rules:2'] });
  assert.deepEqual(effectsOf(await look('Inker.1')), { Inker: ['head:style', 'rules:1'] });
});

test('an attribute set on html in render and a class added to body in an effect are noted', {
  timeout: TEST_MS,
}, async (t) => {
  // The inner component that sets it is not the kit's: the kit component above it is named.
  const mood = await look('Mood.1');
  if (mood === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(mood), { Mood: ['html@data-x'] });
  assert.deepEqual(effectsOf(await look('Dimmer.1')), { Dimmer: ['body@class'] });
});

test('a lookup in the document that matches nothing is noted; one that matches is not', {
  timeout: TEST_MS,
}, async (t) => {
  const seeker = await look('Seeker.1');
  if (seeker === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(seeker), { Seeker: ['missed:[data-berth]'] });
  assert.deepEqual(effectsOf(await look('Caller.1')), { Caller: ['missed:#berth'] });
  assert.deepEqual(effectsOf(await look('Finder.1')), {});
});

test('a listener and an observer are noted, and fired only when the look asks for it', {
  timeout: TEST_MS,
}, async (t) => {
  const listener = await look('Listener.1');
  if (listener === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(listener), { Listener: ['listens:resize'] });
  assert.deepEqual(effectsOf(await look('Minder.1')), { Minder: ['observes:mutation'] });
  assert.deepEqual(effectsOf(await look('Listener.1', { act: { fire: true } })), {
    Listener: ['fired:resize', 'listens:resize'],
  });
  assert.deepEqual(effectsOf(await look('Minder.1', { act: { fire: true } })), {
    Minder: ['fired:mutation', 'observes:mutation'],
  });
});

test('the listeners React puts on a portal’s container are not the component’s: an empty portal notes none, one that also listens for a key notes only that', {
  timeout: TEST_MS,
}, async (t) => {
  const gate = await look('Gate.1');
  if (gate === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(gate), {});
  assert.deepEqual(effectsOf(await look('Latch.1')), { Latch: ['listens:keydown'] });
});

test('a listener that throws when the page fires it is not noted as fired and its error stays out of the page’s, while an observer beside it is noted', {
  timeout: TEST_MS,
}, async (t) => {
  const pair = await look('Pair.1', { act: { fire: true } });
  if (pair === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(pair), {
    Breaker: ['listens:sail'],
    Minder: ['fired:mutation', 'observes:mutation'],
  });
  assert.deepEqual(pair.errors, []);
});

test('what the script of a server drawn component does is noted under it, a new window symbol too', {
  timeout: TEST_MS,
}, async (t) => {
  const dock = await look('Dock.1');
  if (dock === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(dock), { Dock: ['html@data-dock', 'window:dock'] });
});

test('a component that does nothing outside its boxes is absent', {
  timeout: TEST_MS,
}, async (t) => {
  const plain = await look('Plain.1');
  if (plain === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(plain.effects, {});
});

test('a page kept loaded starts each example with neither the storage nor the notes of the one before', {
  timeout: TEST_MS,
}, async (t) => {
  const keeper = await look('Keeper.1', { warm: '1' });
  if (keeper === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(effectsOf(keeper), { Keeper: ['storage:tone'] });
  const recall = await look('Recall.1', { warm: '1' });
  assert.equal(recall?.text, 'no tone');
  assert.deepEqual(recall?.effects, {});
});
