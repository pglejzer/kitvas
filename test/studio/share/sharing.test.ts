import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { addVersion, createDraft, deleteDraft } from '../../../src/drafts/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import { ALONE_MINUTES, MAX_GUESTS, type SharingView } from '../../../src/shared/values/share.ts';
import { closeServer, listenLoopback } from '../../../src/studio/http/listen.ts';
import { createComments } from '../../../src/studio/share/comments/comments.ts';
import { createSharing } from '../../../src/studio/share/sharing.ts';
import type { Tunnel } from '../../../src/studio/share/tunnel/open.ts';
import { NOW, TINY, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { fakeClock } from '../../helpers/studio/fake-clock.ts';
import { openLive } from '../../helpers/studio/live-client.ts';
import {
  guestLive,
  NAME,
  quietTunnel,
  refused,
  SHOW,
  secretOf,
  sharedShop,
  sit,
} from '../../helpers/studio/sharing.ts';
import { call, fakeAssets } from '../../helpers/studio/studio.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { t } from '../../helpers/translate.ts';
import { until } from '../../helpers/wait.ts';

const MINUTE = 60_000;
const LOOK = 15_000;
const SCRIPT = 'a'.repeat(16);

const isCode = (code: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === code;

function setup(open?: (port: number) => Promise<Tunnel>) {
  const { store } = sharedShop();
  const tunnel = quietTunnel();
  const clock = fakeClock(NOW.getTime());
  const told: SharingView[] = [];
  const logs: string[] = [];
  const errors: unknown[] = [];
  const state = { pages: 0, holds: 0 };
  const sharing = createSharing({
    drafts: store,
    t,
    assets: fakeAssets,
    skin: '',
    memory: undefined,
    comments: createComments({
      dir: tempDir(),
      drafts: store,
      now: () => new Date(clock.now()),
      changed: () => undefined,
    }),
    tunnel: open ? { ...tunnel.tool, open } : tunnel.tool,
    clock,
    pages: () => state.pages,
    publish: (view) => told.push(view),
    hold: () => {
      state.holds += 1;
      return () => {
        state.holds -= 1;
      };
    },
    log: (line) => logs.push(line),
    onError: (error) => errors.push(error),
  });
  return { store, sharing, tunnel, clock, told, logs, errors, state };
}

type Setup = ReturnType<typeof setup>;

const succeeded = (slug: string, version = 1) => ({
  slug,
  version,
  state: 'succeeded',
  ms: 5,
  script: SCRIPT,
});

const WAYS: Record<string, { why: string; act(test: Setup): unknown }> = {
  'the person stops it': { why: 'stopped', act: ({ sharing }) => sharing.stop() },
  'the studio closes': { why: 'closed', act: ({ sharing }) => sharing.close() },
  'the tunnel ends': { why: 'dropped', act: ({ tunnel }) => tunnel.drop() },
  'the draft is deleted': {
    why: 'deleted',
    act: ({ store, sharing }) => {
      deleteDraft(store, 'shop', NOW);
      sharing.hear('drafts', { slug: 'shop', change: 'deleted' });
    },
  },
  'no page of the studio is open': {
    why: 'alone',
    act: ({ clock }) => clock.advance(ALONE_MINUTES * MINUTE),
  },
};

for (const [way, { why, act }] of Object.entries(WAYS)) {
  test(`each way it ends ends it: ${way}`, async () => {
    const one = setup();
    const { sharing, tunnel, told, logs, state } = one;
    assert.equal((await sharing.start('shop', SHOW)).on, true);
    assert.equal(state.holds, 1);
    // Somebody is in, so their going away with the door could be told too.
    const { cookie } = await sit(tunnel.seen.port, sharing.addGuest('Anna'));
    const anna = await guestLive(tunnel.seen.port, cookie);
    told.length = 0;
    await act(one);
    await until(() => !sharing.view().on);
    await anna.closed;
    assert.deepEqual(sharing.view(), { on: false });
    assert.equal(await refused(tunnel.seen.port), true, 'the door is closed');
    // The program is gone now, whoever ended it: that ends nothing twice.
    tunnel.drop();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(tunnel.seen.closed, 1);
    assert.equal(state.holds, 0);
    assert.deepEqual(told, [{ on: false }]);
    assert.deepEqual(logs.at(-1), t(`studio.log.share.${why}`, { minutes: ALONE_MINUTES }));
    assert.throws(() => sharing.addGuest('Piotr'), isCode('SHARE_OFF'));
    assert.equal(await sharing.stop(), false);
    assert.deepEqual(one.errors, []);
  });
}

test('a pointer and a selection reach the others and publish no event', async () => {
  const { sharing, tunnel, told } = setup();
  await sharing.start('shop', SHOW);
  const join = async (name: string) => {
    const { cookie } = await sit(tunnel.seen.port, sharing.addGuest(name));
    return guestLive(tunnel.seen.port, cookie);
  };
  const anna = await join('Anna');
  const piotr = await join('Piotr');
  told.length = 0;
  anna.say({ type: 'pointer', at: { on: 'board', x: 1, y: 2 } });
  anna.say({ type: 'select', element: { id: 'Card:div' } });
  await piotr.next((message) => message.type === 'select');
  assert.deepEqual(told, []);
  await sharing.stop();
});

test('a page of the studio keeps the sharing; the ten minutes count from the last one', async () => {
  const { sharing, clock, state } = setup();
  await sharing.start('shop', SHOW);
  state.pages = 1;
  clock.advance(3 * ALONE_MINUTES * MINUTE);
  state.pages = 0;
  clock.advance(ALONE_MINUTES * MINUTE - LOOK);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sharing.view().on, true);
  clock.advance(LOOK);
  await until(() => !sharing.view().on);
});

test('a draft deleted outside the studio ends the sharing', async () => {
  const { store, sharing, clock, state, logs } = setup();
  state.pages = 1;
  await sharing.start('shop', SHOW);
  deleteDraft(store, 'shop', NOW);
  // Made again under the name before the next look: still not the one that was shared.
  const now = new Date(NOW.getTime() + MINUTE);
  createDraft(store, { slug: 'shop', title: 'Another', kit: TINY, now });
  clock.advance(LOOK);
  await until(() => !sharing.view().on);
  assert.equal(logs.at(-1), t('studio.log.share.deleted'));
});

test('one sharing at a time', async () => {
  const { store, sharing } = setup();
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  const first = sharing.start('shop', SHOW);
  const both = async (when: string): Promise<void> => {
    for (const slug of ['shop', 'cart']) {
      await assert.rejects(sharing.start(slug, SHOW), isCode('SHARE_ON'), `${slug}, ${when}`);
    }
  };
  await both('while it starts');
  await first;
  await both('while it is on');
  await sharing.stop();
  assert.equal((await sharing.start('shop', SHOW)).on, true, 'after it a new one starts');
  await sharing.stop();
});

test('a start that fails leaves no door and nothing on', async () => {
  let port = 0;
  const { sharing, told, state } = setup(async (given) => {
    port = given;
    throw new KitvasError('SHARE_TUNNEL_FAILED', { detail: 'x' });
  });
  // Twice: the first failure does not stand in the way of the next try.
  for (const _ of [1, 2]) {
    await assert.rejects(sharing.start('shop', SHOW), isCode('SHARE_TUNNEL_FAILED'));
    assert.equal(await refused(port), true);
  }
  assert.deepEqual(sharing.view(), { on: false });
  assert.deepEqual(told, []);
  assert.equal(state.holds, 0);
});

test('a sharing is on before its address works, and says so once it does', async () => {
  let works: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
    works = resolve;
  });
  const { sharing, told, logs } = setup(async () => ({
    name: NAME,
    ready,
    ended: new Promise(() => undefined),
    close: async () => undefined,
  }));
  const started = await sharing.start('shop', SHOW);
  assert.equal(started.on && started.ready, false);
  sharing.addGuest('Anna');
  works();
  await ready;
  const now = sharing.view();
  assert.equal(now.on && now.ready, true);
  assert.deepEqual(told.at(-1), now);
  assert.equal(logs.at(-1), t('studio.log.share.ready'));
  await sharing.stop();
});

test('a version that is not built opens no tunnel', async () => {
  const { store, sharing, tunnel } = setup();
  addVersion(store, 'shop', NOW);
  await assert.rejects(sharing.start('shop', { ...SHOW, version: 2 }), isCode('SHARE_NOT_BUILT'));
  assert.equal(tunnel.seen.port, 0);
});

for (const way of ['stop', 'close'] as const) {
  test(`${way} while the tunnel opens ends both`, async () => {
    let answer: (tunnel: Tunnel) => void = () => undefined;
    let port = 0;
    let closed = 0;
    const { sharing, told } = setup((given) => {
      port = given;
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    const failed = assert.rejects(sharing.start('shop', SHOW), isCode('SHARE_OFF'));
    await until(() => port > 0);
    await sharing[way]();
    answer({
      name: NAME,
      ready: new Promise(() => undefined),
      ended: new Promise(() => undefined),
      close: async () => {
        closed += 1;
      },
    });
    await failed;
    assert.equal(await refused(port), true);
    assert.equal(closed, 1);
    assert.deepEqual(sharing.view(), { on: false });
    assert.deepEqual(told, []);
  });
}

test('nothing starts once the studio closes', async () => {
  const { sharing, tunnel } = setup();
  await sharing.close();
  await assert.rejects(sharing.start('shop', SHOW), isCode('SHARE_OFF'));
  assert.equal(tunnel.seen.port, 0);
});

const shownOf = (heard: readonly Record<string, unknown>[]) =>
  heard.flatMap((message) =>
    message.type === 'shown'
      ? [message.shown as { version: number; build: number; script?: string }]
      : [],
  );

test('guests follow only builds that worked', async () => {
  const { sharing, tunnel } = setup();
  await sharing.start('shop', SHOW);
  const { cookie } = await sit(tunnel.seen.port, sharing.addGuest('Anna'));
  const anna = await guestLive(tunnel.seen.port, cookie);
  const [first] = shownOf(anna.heard);
  assert.ok(first);

  sharing.hear('build', { slug: 'shop', version: 1, state: 'failed', ms: 5, reason: 'private' });
  sharing.hear('build', succeeded('cart'));
  sharing.hear('source', { slug: 'cart', version: 1, files: {}, by: 'other', board: '' });
  sharing.hear('build', succeeded('shop'));
  await anna.next((message) => shownOf([message])[0]?.script !== undefined);
  assert.deepEqual(
    shownOf(anna.heard).map(({ build, script }) => [build, script]),
    [
      [first.build, undefined],
      [first.build + 1, SCRIPT],
    ],
  );

  // A move on the board is told without a build.
  sharing.hear('source', { slug: 'shop', version: 1, files: {}, by: 'editor', board: '' });
  await until(() => shownOf(anna.heard).length === 3);
  assert.equal(shownOf(anna.heard)[2]?.build, first.build + 1);
  anna.end();
  await sharing.stop();
});

test('a board that cannot be read neither fails what told of it nor ends the sharing', async () => {
  const { store, sharing, errors } = setup();
  await sharing.start('shop', SHOW);
  store.makeDir('shop', 'v1/board/things.json');
  sharing.hear('source', { slug: 'shop', version: 1, files: {}, by: 'editor', board: '' });
  assert.equal(errors.length, 1);
  assert.equal(sharing.view().on, true);
  await sharing.stop();
});

test('guests go to a new version once it is built, and keep the last good page until then', async () => {
  const { store, sharing, tunnel } = setup();
  await sharing.start('shop', SHOW);
  const { port } = tunnel.seen;
  const { cookie, key } = await sit(port, sharing.addGuest('Anna'));
  const anna = await guestLive(port, cookie);
  const server = createServer();
  server.on('upgrade', (request, socket, head) => sharing.connect(request, socket, head));
  const host = await openLive(await listenLoopback(server, 0), '/', { host: 'studio' });
  assert.ok('say' in host);

  addVersion(store, 'shop', NOW);
  host.say({ type: 'show', show: { ...SHOW, version: 2 } });
  sharing.hear('build', { slug: 'shop', version: 2, state: 'failed', ms: 5 });
  const page = (version: number): Promise<number> =>
    call(port, {
      path: `/f/${key}/draft/v${version}/html/index.html`,
      headers: { host: NAME },
    }).then((answer) => answer.status);
  assert.equal(await page(1), 200);
  assert.equal(await page(2), 404);

  writeVersionFiles(store, 'shop', 2, { 'build/html/index.html': '<!doctype html>' });
  // The host's wish and the build come on two lines, in either order.
  await until(() => {
    sharing.hear('build', succeeded('shop', 2));
    return shownOf(anna.heard).some((shown) => shown.version === 2);
  });
  assert.equal(await page(2), 200);
  assert.equal(await page(1), 404);
  host.end();
  anna.end();
  await sharing.stop();
  await closeServer(server);
});

test("the host's name stays from one sharing to the next, and reaches the guests", async () => {
  const { sharing, tunnel, told } = setup();
  assert.deepEqual(sharing.rename('Nina'), { on: false });
  assert.deepEqual(told, [], 'nothing is shared, so nothing is told');
  for (const _ of [1, 2]) {
    const view = await sharing.start('shop', SHOW);
    assert.equal(view.on && view.host, 'Nina');
    const { cookie } = await sit(tunnel.seen.port, sharing.addGuest('Anna'));
    const anna = await guestLive(tunnel.seen.port, cookie);
    const people = anna.heard.find((message) => message.type === 'people');
    assert.match(JSON.stringify(people), /"Nina"/);
    anna.end();
    await sharing.stop();
  }
});

test("a guest gets neither the host's name nor the word a host with no name goes by", async () => {
  const { sharing, tunnel } = setup();
  sharing.rename('Anna');
  await sharing.start('shop', SHOW);
  const { cookie } = await sit(tunnel.seen.port, sharing.addGuest('Piotr'));
  const guest = await guestLive(tunnel.seen.port, cookie);
  for (const name of ['anna', 'host']) {
    const before = guest.heard.length;
    guest.say({ type: 'name', name });
    await until(() => guest.heard.length > before);
    const people = guest.heard.findLast(({ type }) => type === 'people')?.people;
    assert.deepEqual(
      (people as { name: string }[]).map((one) => one.name),
      ['Anna', 'Piotr'],
      name,
    );
  }
  guest.end();
  await sharing.stop();
});

test('ten guests are the most; one who is out makes room, and has no new link', async () => {
  const { sharing, told } = setup();
  assert.throws(() => sharing.addGuest('Anna'), isCode('SHARE_OFF'));
  await sharing.start('shop', SHOW);
  const passes = Array.from({ length: MAX_GUESTS }, (_, at) => sharing.addGuest(`Guest ${at}`));
  assert.throws(() => sharing.addGuest('One more'), isCode('SHARE_FULL'));
  const [first] = passes;
  assert.ok(first);
  told.length = 0;
  const view = sharing.endGuest(first.id);
  assert.equal(view.on && view.guests.length, MAX_GUESTS - 1);
  assert.deepEqual(told.at(-1), view, 'every page hears who is left');
  assert.throws(() => sharing.newLink(first.id), isCode('ROUTE_NOT_FOUND'));
  assert.notEqual(secretOf(sharing.addGuest('Anna')), secretOf(first));
  await sharing.stop();
});
