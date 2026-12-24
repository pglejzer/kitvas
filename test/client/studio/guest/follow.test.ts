import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Frame } from '../../../../client/studio/frames.ts';
import { createFollow, type ShownMessage } from '../../../../client/studio/guest/follow.ts';
import type { SharedThing, Shown } from '../../../../src/shared/values/share.ts';

const FIRST: Shown = {
  version: 2,
  build: 4,
  state: 'default',
  stateLabel: 'Default',
  choice: {},
  width: 1280,
  cards: 1,
};
const CARD1: SharedThing = { name: 'Card1', box: 300, card: 1280, x: 1400, y: 0 };

const says = (
  change: Partial<Shown>,
  links: string[] = [],
  things: SharedThing[] = [],
): ShownMessage => ({ type: 'shown', shown: { ...FIRST, ...change }, things, links });

/** The page's card and a thing's frame; every port writes what it was asked into `log`. */
function setup() {
  const frame = (name: string): Frame => ({
    role: 'current',
    channel: name,
    element: {} as HTMLIFrameElement,
    ready: false,
  });
  const lead = frame('lead');
  const thing = frame('thing');
  const log: string[] = [];
  const follow = createFollow(
    {
      lead,
      frames: () => [lead, thing],
      cards: () => [lead],
      take: ({ version, script }) => log.push(`take ${version} ${script}`),
      state: ({ channel }, state) => log.push(`state ${channel} ${state}`),
      options: ({ channel }, choice) => log.push(`options ${channel} ${JSON.stringify(choice)}`),
      links: ({ channel }, ids) => log.push(`links ${channel} [${ids.join(' ')}]`),
      paint: () => log.push('paint'),
      beside: (shown, things) =>
        log.push(`beside ${shown.cards} [${things.map(({ name }) => name).join(' ')}]`),
    },
    FIRST,
  );
  const ready = (one: Frame, has = { state: 'default', choice: {} }): void => {
    one.ready = true;
    follow.ready(one, has);
  };
  /** What was asked since the last call. */
  const since = (): string[] => log.splice(0);
  return { lead, thing, follow, ready, since };
}

test('no other card and no thing is made before the first card is ready', () => {
  const { lead, follow, ready, since } = setup();
  follow.hear(says({ cards: 3 }, [], [CARD1]));
  assert.deepEqual(since(), ['paint']);
  ready(lead);
  assert.deepEqual(since(), ['links lead []', 'beside 3 [Card1]']);
  ready(lead);
  assert.deepEqual(since(), ['links lead []'], 'a later render makes nothing again');
});

test("a change of this window's view paints again and tells no frame", () => {
  const { lead, follow, ready, since } = setup();
  follow.hear(says({ state: 'empty', choice: { theme: 'dark' } }, ['app.tsx:a'], [CARD1]));
  since();
  follow.again();
  assert.deepEqual(since(), ['paint'], 'nothing beside before the first card is ready');
  ready(lead, { state: 'empty', choice: { theme: 'dark' } });
  since();
  follow.again();
  assert.deepEqual(since(), ['paint', 'beside 1 [Card1]']);
});

test('another version is taken once, with nothing sent to the page that goes', () => {
  const { lead, follow, ready, since } = setup();
  ready(lead);
  since();
  const next = says({ version: 3, build: 5, state: 'empty', script: 'aa' });
  follow.hear(next);
  assert.deepEqual(since(), ['paint', 'take 3 aa', 'beside 1 []']);
  follow.hear(next);
  assert.deepEqual(since(), ['paint', 'beside 1 []']);
});

test('after a break a card takes the build only when it missed one', () => {
  const { lead, follow, ready, since } = setup();
  ready(lead);
  since();
  follow.hear(says({}));
  assert.deepEqual(since(), ['paint', 'beside 1 []']);
  follow.hear(says({ build: 7, script: 'bb' }));
  assert.deepEqual(since(), ['paint', 'take 2 bb', 'beside 1 []']);
});

test('a state goes to the page, options and links to the things too', () => {
  const { lead, thing, follow, ready, since } = setup();
  ready(lead);
  ready(thing);
  since();
  follow.hear(says({ state: 'empty', choice: { theme: 'dark' } }, ['app.tsx:a']));
  assert.deepEqual(since(), [
    'paint',
    'state lead empty',
    'options lead {"theme":"dark"}',
    'options thing {"theme":"dark"}',
    'links lead [app.tsx:a]',
    'links thing [app.tsx:a]',
    'beside 1 []',
  ]);
});

test('a frame that comes with an older state or options is told the ones shown', () => {
  const { lead, follow, ready, since } = setup();
  follow.hear(says({ state: 'empty', choice: { theme: 'dark' } }));
  assert.deepEqual(since(), ['paint'], 'nothing is sent to a frame that is not ready');
  ready(lead, { state: 'default', choice: {} });
  assert.deepEqual(since(), [
    'state lead empty',
    'options lead {"theme":"dark"}',
    'links lead []',
    'beside 1 []',
  ]);
});
