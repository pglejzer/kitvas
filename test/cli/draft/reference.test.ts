import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { shootReferences } from '../../../src/checks/app/reference/reference-shots.ts';
import type { Browser, BrowserSession, Survey, SurveyReport } from '../../../src/checks/index.ts';
import { createDraftCommand, runCli } from '../../../src/cli/index.ts';
import { createFsDraftStore } from '../../../src/drafts/adapters/fs-draft-store.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import { initWorkspace, PLUGIN_ROOT, workspaceDir } from '../../../src/shared/index.ts';
import { page } from '../../checks/rules/facts.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';
import { tempDir } from '../../helpers/tmp.ts';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

type Page = { url: string; state: string; path?: string; message?: string };

function harness(survey: (input: Survey) => SurveyReport | undefined = () => undefined) {
  const out: string[] = [];
  const err: string[] = [];
  const io = {
    out: (text: string) => out.push(text),
    err: (text: string) => err.push(text),
    cwd: tempDir(),
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  initWorkspace(io.cwd);
  writeFileSync(join(io.cwd, '.kitvas', 'decisions.md'), '---\nkit: tiny\n---\n');
  const surveys: Survey[] = [];
  let opened = 0;
  let running = 0;
  let most = 0;
  const session: BrowserSession = {
    name: 'fake',
    visit: () => Promise.reject(new Error('unused')),
    survey: async (input) => {
      surveys.push(input);
      running += 1;
      most = Math.max(most, running);
      await setImmediate();
      running -= 1;
      const report = survey(input) ?? {
        state: 'surveyed' as const,
        facts: page([]),
        inventory: [],
        pictures: [],
        counts: { spacing: [], radii: [], shadows: [], sizes: [] },
        modules: [],
        look: { colours: [], families: [], roles: [], motion: [] },
        viewportMeta: true,
      };
      if (report.state === 'surveyed') {
        mkdirSync(dirname(input.shot), { recursive: true });
        writeFileSync(input.shot, PNG);
      }
      return report;
    },
    close: () => Promise.resolve(),
  };
  const browser: Browser = {
    open: () => {
      opened += 1;
      return Promise.resolve(session);
    },
  };
  const draftsAt = (cwd: string) => createFsDraftStore(join(workspaceDir(cwd), 'drafts'));
  const command = createDraftCommand({
    draftsAt,
    kits: createFolderKitStore(FIXTURE_KITS),
    reference: (project, input, t) =>
      shootReferences(
        {
          drafts: draftsAt(project),
          browser,
          lookup: () => Promise.resolve(['93.184.216.34']),
          t,
        },
        input,
      ),
  });
  const run = (...argv: string[]) => runCli(argv, [command], io);
  const data = <T>(): T => (JSON.parse(out.at(-1) ?? '') as { data: T }).data;
  const error = (): { code: string; message: string } =>
    (JSON.parse(err.at(-1) ?? '') as { error: { code: string; message: string } }).error;
  const shotsDir = (slug: string) => join(io.cwd, '.kitvas', 'drafts', slug, 'reference', 'shots');
  return { out, io, run, data, error, surveys, shotsDir, opened: () => opened, most: () => most };
}

async function withDraft(h: ReturnType<typeof harness>) {
  assert.equal(await h.run('draft', 'new', 'shop', '--json'), 0);
}

const files = (dir: string) => (existsSync(dir) ? readdirSync(dir).sort() : []);

test('draft reference shoots four pages at once and answers in the order of the addresses', async () => {
  const h = harness();
  await withDraft(h);
  const urls = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => `https://${name}.example.com/`);
  const code = await h.run(
    'draft',
    'reference',
    'shop',
    ...urls.flatMap((url) => ['--url', url]),
    '--json',
  );
  assert.equal(code, 0);
  assert.equal(h.most(), 4);
  assert.deepEqual(
    h.data<{ pages: Page[] }>().pages.map((entry) => entry.url),
    urls,
  );
});

test('draft reference shoots two pages into two files', async () => {
  const h = harness();
  await withDraft(h);
  const code = await h.run(
    'draft',
    'reference',
    'shop',
    '--url',
    'https://example.com/pricing',
    '--url',
    'https://example.org/',
    '--json',
  );
  assert.equal(code, 0);
  const answer = h.data<{ view: string; slug: string; pages: Page[] }>();
  assert.equal(answer.view, 'reference');
  assert.equal(answer.slug, 'shop');
  assert.deepEqual(
    answer.pages.map((entry) => entry.state),
    ['shot', 'shot'],
  );
  assert.deepEqual(files(h.shotsDir('shop')), ['example-com-pricing.png', 'example-org.png']);
  for (const entry of answer.pages) {
    assert.ok(entry.path && isAbsolute(entry.path));
    assert.ok(entry.path.startsWith(h.shotsDir('shop')));
    assert.ok(existsSync(entry.path));
  }
  assert.ok(h.surveys.every((survey) => survey.width === 1280));
});

test('a failed page is told and the other is still shot', async () => {
  const h = harness((input) =>
    input.url.includes('broken') ? { state: 'failed', error: 'timeout' } : undefined,
  );
  await withDraft(h);
  const code = await h.run(
    'draft',
    'reference',
    'shop',
    '--url',
    'https://broken.example.com/',
    '--url',
    'https://example.com/',
    '--json',
  );
  assert.equal(code, 0);
  const { pages } = h.data<{ pages: Page[] }>();
  assert.equal(pages[0]?.state, 'failed');
  assert.match(pages[0]?.message ?? '', /could not be scanned: timeout/);
  assert.equal(pages[1]?.state, 'shot');
  assert.deepEqual(files(h.shotsDir('shop')), ['example-com.png']);
});

test('a blocked page is told and the other is still shot', async () => {
  const h = harness((input) =>
    input.url.includes('localhost') ? { state: 'blocked', url: input.url } : undefined,
  );
  await withDraft(h);
  const code = await h.run(
    'draft',
    'reference',
    'shop',
    '--url',
    'http://localhost:3000/',
    '--url',
    'https://example.com/',
    '--json',
  );
  assert.equal(code, 0);
  const { pages } = h.data<{ pages: Page[] }>();
  assert.equal(pages[0]?.state, 'blocked');
  assert.match(pages[0]?.message ?? '', /private or local address/);
  assert.equal(pages[1]?.state, 'shot');
});

test('draft reference without --url is a usage error', async () => {
  const h = harness();
  await withDraft(h);
  assert.equal(await h.run('draft', 'reference', 'shop', '--json'), 2);
  assert.equal(h.error().code, 'USAGE');
  assert.equal(h.opened(), 0);
});

test('an address that is not http or https is refused before anything is shot', async () => {
  const h = harness();
  await withDraft(h);
  const code = await h.run(
    'draft',
    'reference',
    'shop',
    '--url',
    'https://example.com/',
    '--url',
    'ftp://x',
    '--json',
  );
  assert.notEqual(code, 0);
  assert.equal(h.error().code, 'USAGE');
  assert.equal(h.opened(), 0);
  assert.deepEqual(h.surveys, []);
});

test('an unknown draft is refused before a browser opens', async () => {
  const h = harness();
  assert.notEqual(
    await h.run('draft', 'reference', 'nope', '--url', 'https://example.com/', '--json'),
    0,
  );
  assert.equal(h.error().code, 'DRAFT_NOT_FOUND');
  assert.equal(h.opened(), 0);
});

test('the same address in two runs ends in one file, other paths of a host in more', async () => {
  const h = harness();
  await withDraft(h);
  const url = (address: string) => ['draft', 'reference', 'shop', '--url', address, '--json'];
  await h.run(...url('https://example.com/a'));
  await h.run(...url('https://example.com/a'));
  assert.deepEqual(files(h.shotsDir('shop')), ['example-com-a.png']);
  await h.run(...url('https://example.com/b'));
  assert.deepEqual(files(h.shotsDir('shop')), ['example-com-a.png', 'example-com-b.png']);
});
