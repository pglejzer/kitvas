import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { hold } from '../../../../client/frame/page/busy.ts';
import {
  type Bundle,
  createSwap,
  MAX_SWAPS,
  pagePorts,
  type Ran,
  register,
  running,
  SWAP_TIMEOUT_MS,
  sameFile,
} from '../../../../client/frame/page/swap.ts';
import { draftBanner } from '../../../../src/render/domain/parts.ts';
import { fakeClock } from '../../../helpers/studio/fake-clock.ts';

/** Lets every promise that can settle now settle. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const bundle = (fields: Partial<Bundle> = {}): Bundle => ({
  states: ['default'],
  options: [],
  initial: 'default',
  mount: () => ({ render: () => undefined, unmount: () => undefined }),
  runtime: 'r1',
  ...fields,
});

type Options = {
  /** The page's own `idle`, in place of the fake gesture. */
  idle?: () => Promise<void>;
  /** The page cannot even start a sheet. */
  noSheet?: boolean;
  /** What the page's own draft script said of itself (ADR 0102, ADR 0103). */
  ran?: Ran;
  /** React cannot draw the new code in place. */
  refreshFails?: boolean;
};

/** Names of draft scripts: the one a page loaded with, and the one of a build with new code. */
const SHOWN = 'a'.repeat(16);
const NEWER = 'b'.repeat(16);

/** What a draft script says of itself (`src/render/domain/parts.ts`): on k1 and e1 by default. */
const record = (name: string, fields: Partial<Ran> = {}): Ran => ({
  name,
  key: 'k1',
  entry: 'e1',
  ids: {},
  whole: false,
  ...fields,
});

/** A swap over a fake page. `log` is what the page was asked and what the studio heard, in order. */
function setup(options: Options = {}) {
  const clock = fakeClock();
  const log: string[] = [];
  const answers: { step: string; scroll: { x: number; y: number } | undefined }[] = [];
  const sheets: { live: number; load(ok: boolean): void }[] = [];
  const scripts: { live: number; end(): void }[] = [];
  /** The scripts whose element ids the page was told to read, by name, in order. */
  const shows: string[] = [];
  let gesture: Promise<void> | null = null;
  /** What the last draft script that ran in the page said of itself. */
  let ran = options.ran;
  const swap = createSwap({
    page: {
      idle: options.idle ?? (() => gesture ?? Promise.resolve()),
      sheet(live) {
        if (options.noSheet) throw new Error('no document');
        log.push(`sheet ${live}`);
        let load: (ok: boolean) => void = () => undefined;
        const loaded = new Promise<boolean>((resolve) => {
          load = resolve;
        });
        sheets.push({ live, load });
        return {
          loaded,
          use: () => {
            log.push(`use ${live}`);
          },
          drop: () => {
            log.push(`drop ${live}`);
          },
        };
      },
      script(live) {
        log.push(`script ${live}`);
        return new Promise((resolve) => {
          scripts.push({ live, end: resolve });
        });
      },
      ran: () => ran,
      show: (said) => {
        shows.push(said.name);
      },
      after: (ms, fn) => clock.after(ms, fn),
    },
    runtime: 'r1',
    take(handed, sheet) {
      if (handed.initial === 'broken') throw new Error('the render cannot be replaced');
      sheet.use();
      log.push(`take ${handed.initial}`);
    },
    refresh(sheet) {
      if (options.refreshFails) throw new Error('React could not draw the new code');
      sheet.use();
      log.push('refresh');
    },
    restyle(sheet) {
      sheet.use();
      log.push('restyle');
    },
    scroll: () => ({ x: 3, y: 600 }),
    answer: (live, step, scroll) => {
      log.push(`${step} ${live}`);
      answers.push({ step, scroll });
    },
  });
  return {
    answers,
    clock,
    log,
    sheets,
    scripts,
    shows,
    swap,
    /** A gesture begins on the page; the function it returns ends it. */
    startGesture(): () => void {
      let end: () => void = () => undefined;
      gesture = new Promise<void>((resolve) => {
        end = resolve;
      });
      return () => {
        gesture = null;
        end();
      };
    },
    /** The sheet of the build asked for last loads. */
    async sheetLoads(ok = true): Promise<void> {
      sheets.at(-1)?.load(ok);
      await settled();
    },
    /** The running script says `said` of itself and hands `handed` over (when given), and ends. */
    async scriptRuns(handed?: Bundle, said?: Ran): Promise<void> {
      if (said !== undefined) ran = said;
      if (handed) swap.hand(handed);
      scripts.at(-1)?.end();
      await settled();
    },
    /** One swap of build `live` that runs its script, with nothing in its way. */
    async takes(live: number): Promise<void> {
      swap.ask(live);
      await settled();
      sheets.at(-1)?.load(true);
      await settled();
      swap.hand(bundle());
      scripts.at(-1)?.end();
      await settled();
    },
  };
}

test('a build is taken: its sheet loads, its bundle runs, and the studio hears ready once', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  assert.deepEqual(page.log, ['sheet 1'], 'no script before the sheet is there');
  await page.sheetLoads();
  assert.deepEqual(page.log, ['sheet 1', 'script 1']);
  await page.scriptRuns(bundle());
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'use 1', 'take default', 'ready 1']);
  assert.equal(page.clock.pending(), 0, 'no timer is left behind');
});

test('a bundle made with another frame runtime is not taken', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads();
  await page.scriptRuns(bundle({ runtime: 'r2' }));
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'drop 1', 'failed 1']);
});

test('a failed swap carries the scroll the page has; no other answer does', async () => {
  const failing = setup();
  failing.swap.ask(1);
  await settled();
  await failing.sheetLoads(false);
  assert.deepEqual(failing.answers, [{ step: 'failed', scroll: { x: 3, y: 600 } }]);
  const ready = setup();
  await ready.takes(1);
  assert.deepEqual(ready.answers, [{ step: 'ready', scroll: undefined }]);
});

test('a sheet that cannot load fails the swap, and no script runs', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads(false);
  assert.deepEqual(page.log, ['sheet 1', 'drop 1', 'failed 1']);
});

test('a sheet that does not come in time fails the swap', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  page.clock.advance(SWAP_TIMEOUT_MS - 1);
  await settled();
  assert.deepEqual(page.log, ['sheet 1']);
  page.clock.advance(1);
  await settled();
  assert.deepEqual(page.log, ['sheet 1', 'drop 1', 'failed 1']);
});

test('a script that ran and handed nothing over fails the swap', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads();
  await page.scriptRuns();
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'drop 1', 'failed 1']);
});

test('a bundle that does not come in time fails the swap, and a late one is dropped', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads();
  page.clock.advance(SWAP_TIMEOUT_MS);
  await settled();
  const failed = ['sheet 1', 'script 1', 'drop 1', 'failed 1'];
  assert.deepEqual(page.log, failed);
  await page.scriptRuns(bundle(), record(NEWER));
  assert.deepEqual(page.log, failed, 'nothing is taken after the answer');
  assert.deepEqual(page.shows, [], 'the element ids stay those of the render shown');
});

test('a render that cannot be replaced fails the swap', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads();
  await page.scriptRuns(bundle({ initial: 'broken' }));
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'drop 1', 'failed 1']);
});

test('a page that cannot start the sheet fails the swap', async () => {
  const page = setup({ noSheet: true });
  page.swap.ask(1);
  await settled();
  assert.deepEqual(page.log, ['failed 1']);
});

test('a failed swap leaves the page able to take the next build', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads(false);
  await page.takes(2);
  assert.deepEqual(page.log.slice(-3), ['use 2', 'take default', 'ready 2']);
});

test('under a gesture nothing is loaded: the studio hears held, then free', async () => {
  const page = setup();
  const end = page.startGesture();
  page.swap.ask(1);
  await settled();
  assert.deepEqual(page.log, ['held 1']);
  end();
  await settled();
  assert.deepEqual(page.log, ['held 1', 'free 1'], 'the frame takes nothing on its own');
  // The studio asks again.
  page.swap.ask(1);
  await settled();
  assert.deepEqual(page.log, ['held 1', 'free 1', 'sheet 1']);
});

test('a gesture that begins while the build loads keeps its page: the bundle is dropped', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads();
  const end = page.startGesture();
  await page.scriptRuns(bundle());
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'held 1']);
  end();
  await settled();
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'held 1', 'drop 1', 'free 1']);
});

test('a build asked for under a gesture is held too, and the newest one is the one set free', async () => {
  const page = setup();
  const end = page.startGesture();
  page.swap.ask(1);
  await settled();
  page.swap.ask(2);
  assert.deepEqual(page.log, ['held 1', 'held 2']);
  end();
  await settled();
  assert.deepEqual(page.log, ['held 1', 'held 2', 'free 2']);
});

test('a newer build replaces the one whose sheet loads, which never answers', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  page.swap.ask(2);
  await page.sheetLoads();
  assert.deepEqual(page.log, ['sheet 1', 'drop 1', 'sheet 2']);
  await page.sheetLoads();
  await page.scriptRuns(bundle());
  assert.deepEqual(page.log.slice(3), ['script 2', 'use 2', 'take default', 'ready 2']);
});

test('a newer build replaces the one whose bundle runs: that bundle is not taken', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  await page.sheetLoads();
  page.swap.ask(2);
  await page.scriptRuns(bundle({ initial: 'older' }));
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'drop 1', 'sheet 2']);
});

test('of several builds asked for meanwhile only the last one is taken', async () => {
  const page = setup();
  page.swap.ask(1);
  await settled();
  page.swap.ask(2);
  page.swap.ask(3);
  await page.sheetLoads();
  assert.deepEqual(page.log, ['sheet 1', 'drop 1', 'sheet 3']);
});

test('a document takes a set number of builds, then gives the page up', async () => {
  const page = setup();
  for (let live = 1; live <= MAX_SWAPS; live += 1) await page.takes(live);
  assert.equal(page.log.filter((line) => line.startsWith('ready ')).length, MAX_SWAPS);
  const before = page.log.length;
  page.swap.ask(MAX_SWAPS + 1);
  await settled();
  assert.deepEqual(page.log.slice(before), [`failed ${MAX_SWAPS + 1}`], 'nothing is loaded');
});

test('a build of the script the render came from takes its sheet alone and keeps the render', async () => {
  const page = setup({ ran: record(SHOWN) });
  page.swap.ask(1, SHOWN);
  await settled();
  assert.deepEqual(page.log, ['sheet 1']);
  await page.sheetLoads();
  assert.deepEqual(page.log, ['sheet 1', 'use 1', 'restyle', 'ready 1'], 'no script, no take');
  assert.equal(page.clock.pending(), 0, 'no timer is left behind');
});

test('new code on the vendor part and the entry shown is refreshed into the render', async () => {
  const page = setup({ ran: record(SHOWN) });
  page.swap.ask(1, NEWER);
  await settled();
  await page.sheetLoads();
  await page.scriptRuns(bundle(), record(NEWER));
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'use 1', 'refresh', 'ready 1'], 'no take');
  assert.deepEqual(page.shows, [NEWER], 'the element ids of the new script');
  // From then on it is the one shown: a build of the same script takes its sheet alone.
  page.swap.ask(2, NEWER);
  await settled();
  await page.sheetLoads();
  assert.deepEqual(page.log.slice(5), ['sheet 2', 'use 2', 'restyle', 'ready 2']);
});

test('a script on another vendor part or entry, or not read whole, or none shown: taken whole', async () => {
  const cases: { shown?: Ran; ran: Ran }[] = [
    { shown: record(SHOWN), ran: record(NEWER, { key: 'k2' }) },
    { shown: record(SHOWN), ran: record(NEWER, { entry: 'e2' }) },
    { shown: record(SHOWN), ran: record(NEWER, { whole: true }) },
    { shown: record(SHOWN, { whole: true }), ran: record(NEWER) },
    // The page's own script said nothing of itself.
    { ran: record(NEWER) },
  ];
  for (const { shown, ran } of cases) {
    const page = setup(shown === undefined ? {} : { ran: shown });
    page.swap.ask(1, NEWER);
    await settled();
    await page.sheetLoads();
    await page.scriptRuns(bundle(), ran);
    const taken = ['sheet 1', 'script 1', 'use 1', 'take default', 'ready 1'];
    assert.deepEqual(page.log, taken, JSON.stringify({ shown, ran }));
    assert.deepEqual(page.shows, [NEWER]);
  }
});

test('a refresh that throws takes the bundle whole, which is then the one shown', async () => {
  const page = setup({ ran: record(SHOWN), refreshFails: true });
  page.swap.ask(1, NEWER);
  await settled();
  await page.sheetLoads();
  await page.scriptRuns(bundle(), record(NEWER));
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'use 1', 'take default', 'ready 1']);
  page.swap.ask(2, NEWER);
  await settled();
  await page.sheetLoads();
  assert.deepEqual(page.log.slice(5), ['sheet 2', 'use 2', 'restyle', 'ready 2']);
});

test('a build on another entry is taken whole, and from then on it is the one shown', async () => {
  const page = setup({ ran: record(SHOWN) });
  page.swap.ask(1, NEWER);
  await settled();
  await page.sheetLoads();
  await page.scriptRuns(bundle(), record(NEWER, { entry: 'e2' }));
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'use 1', 'take default', 'ready 1']);
  page.swap.ask(2, NEWER);
  await settled();
  await page.sheetLoads();
  assert.deepEqual(page.log.slice(5), ['sheet 2', 'use 2', 'restyle', 'ready 2']);
  // A swap that names no script, as from a studio that does not know it, runs its script.
  page.swap.ask(3);
  await settled();
  await page.sheetLoads();
  assert.deepEqual(page.log.slice(9), ['sheet 3', 'script 3']);
});

test('a script that ran but was not taken is not the one shown', async () => {
  const page = setup({ ran: record(SHOWN) });
  page.swap.ask(1, NEWER);
  await settled();
  await page.sheetLoads();
  const end = page.startGesture();
  await page.scriptRuns(bundle(), record(NEWER));
  end();
  await settled();
  assert.deepEqual(page.log.slice(-2), ['drop 1', 'free 1']);
  assert.deepEqual(page.shows, [], 'the element ids stay those of the render shown');
  // The render still came from the page's own script: the build is asked for whole again.
  page.swap.ask(1, NEWER);
  await settled();
  await page.sheetLoads();
  assert.equal(page.log.at(-1), 'script 1');
});

test('sheets taken alone do not count toward the builds a document takes', async () => {
  const page = setup({ ran: record(SHOWN) });
  for (let live = 1; live <= MAX_SWAPS + 1; live += 1) {
    page.swap.ask(live, SHOWN);
    await settled();
    await page.sheetLoads();
  }
  assert.equal(page.log.filter((line) => line.startsWith('ready ')).length, MAX_SWAPS + 1);
  await page.takes(MAX_SWAPS + 2);
  assert.equal(page.log.at(-1), `ready ${MAX_SWAPS + 2}`);
});

test('an index.js built for another vendor part throws before it runs: the swap fails', async () => {
  const page = setup({ ran: record(SHOWN) });
  page.swap.ask(1, NEWER);
  await settled();
  await page.sheetLoads();
  // Build 1's script as the page runs it, on a vendor part with another key.
  const frame = { __KITVAS_VENDOR__: { key: 'old', modules: {} } };
  const banner = draftBanner({ key: 'new', script: NEWER, entry: 'e1', ids: {} });
  const script = `${banner}\nglobalThis.ran = 1;`;
  assert.throws(() => runInNewContext(script, frame), /built for another vendor\.js/);
  assert.deepEqual(Object.keys(frame), ['__KITVAS_VENDOR__'], 'nothing of the part ran');
  // A script that throws still ends: it handed nothing over.
  await page.scriptRuns();
  assert.deepEqual(page.log, ['sheet 1', 'script 1', 'drop 1', 'failed 1']);
});

test("the page's ports read what the draft script said of itself, and show its ids", () => {
  const ports = pagePorts();
  assert.equal(ports.ran(), undefined);
  try {
    // A page built before ADR 0103 named its script only.
    Reflect.set(globalThis, '__KITVAS_SCRIPT__', SHOWN);
    assert.equal(ports.ran(), undefined);
    const ids = { 'src/tsx/index.tsx:12:7': 'index:Hero' };
    Reflect.set(globalThis, '__KITVAS_SCRIPT__', { name: SHOWN, key: 'k1', entry: 'e1', ids });
    assert.deepEqual(ports.ran(), record(SHOWN, { ids }));
    Reflect.set(globalThis, '__KITVAS_SCRIPT__', { ...record(SHOWN), whole: true });
    assert.equal(ports.ran()?.whole, true);
    ports.show(record(SHOWN, { ids }));
    assert.equal(Reflect.get(globalThis, '__KITVAS_IDS__'), ids);
  } finally {
    Reflect.deleteProperty(globalThis, '__KITVAS_SCRIPT__');
    Reflect.deleteProperty(globalThis, '__KITVAS_IDS__');
  }
});

test('a bundle handed over when none was asked for is dropped', async () => {
  const page = setup();
  page.swap.hand(bundle());
  await settled();
  assert.deepEqual(page.log, []);
});

test("the page's own gestures hold a swap (busy.ts)", async () => {
  const page = setup({ idle: pagePorts().idle });
  const end = hold();
  page.swap.ask(1);
  await settled();
  assert.deepEqual(page.log, ['held 1']);
  end();
  await settled();
  assert.deepEqual(page.log, ['held 1', 'free 1']);
  page.swap.ask(1);
  await settled();
  assert.deepEqual(page.log, ['held 1', 'free 1', 'sheet 1'], 'no gesture: the build loads');
});

test('two addresses name one file whatever their queries say', () => {
  const sheet = 'http://kitvas.localhost:5174/f/key/shop/v2/css/index.css';
  assert.equal(sameFile(sheet, `${sheet}?live=3`), true);
  assert.equal(sameFile(`${sheet}?live=2`, `${sheet}?live=3#x`), true);
  assert.equal(sameFile(sheet, sheet.replace('/v2/', '/v3/')), false);
  assert.equal(sameFile(sheet, sheet.replace(':5174', ':5180')), false);
  assert.equal(sameFile(sheet, 'not an address'), false);
  assert.equal(sameFile('', ''), false);
});

test('the first runtime of a document is found by the bundles that run in it later', () => {
  const scope: { __KITVAS_FRAME__?: (handed: Bundle) => void } = {};
  assert.equal(running(scope), undefined, 'a fresh document runs none');
  const handed: Bundle[] = [];
  register((one) => {
    handed.push(one);
  }, scope);
  const first = bundle();
  running(scope)?.(first);
  assert.deepEqual(handed, [first]);
});
