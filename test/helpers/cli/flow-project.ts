// A project for the `link` and `flow` commands: `shop` (built, two elements), `cart` (two states)
// and a craft draft `chip`, in a temporary workspace.

import { join } from 'node:path';
import type { Command, DraftDeps } from '../../../src/cli/index.ts';
import { runCli } from '../../../src/cli/index.ts';
import { createFsDraftStore } from '../../../src/drafts/adapters/fs-draft-store.ts';
import { createDraft } from '../../../src/drafts/index.ts';
import { PLUGIN_ROOT, workspaceDir } from '../../../src/shared/index.ts';
import { layeredStore, tempProject } from '../../kit/helpers/project-kit.ts';
import { NOW, TINY, writeVersionFiles } from '../draft/drafts.ts';
import { tempDir } from '../tmp.ts';

export const HERO = 'sections/Hero:section/Button';
export const SUMMARY = 'sections/OrderSummary:section/Button';

/** The ids file of a build holding these elements, each on its own line. */
export const idsFile = (...ids: string[]): string =>
  JSON.stringify({
    schemaVersion: 1,
    ids: Object.fromEntries(
      ids.map((id, at) => [id, { file: 'src/tsx/x.tsx', line: at + 1, column: 1, tag: 'button' }]),
    ),
  });

export function flowProject(name: string, create: (deps: DraftDeps) => Command) {
  const cwd = tempProject();
  const store = createFsDraftStore(join(workspaceDir(cwd), 'drafts'));
  createDraft(store, { slug: 'shop', title: 'Shop', kit: TINY, now: NOW });
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile(HERO, SUMMARY) });
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  writeVersionFiles(store, 'cart', 1, {
    'src/json/states.json': JSON.stringify({
      schemaVersion: 1,
      default: 'filled',
      states: [
        { id: 'filled', label: 'With data' },
        { id: 'empty', label: 'Empty' },
      ],
    }),
  });
  createDraft(store, {
    slug: 'chip',
    title: 'Chip',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'component', name: 'Chip', description: 'A small tag' },
  });
  const command = create({ draftsAt: () => store, kits: layeredStore(cwd) });
  const out: string[] = [];
  const err: string[] = [];
  const io = {
    out: (line: string) => out.push(line),
    err: (line: string) => err.push(line),
    cwd,
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  return {
    cwd,
    store,
    run: (...argv: string[]) => runCli([name, ...argv, '--json'], [command], io),
    data: (): Record<string, unknown> =>
      (JSON.parse(out.at(-1) ?? '') as { data: Record<string, unknown> }).data,
    error: (): { code: string; message: string } =>
      (JSON.parse(err.at(-1) ?? '') as { error: { code: string; message: string } }).error,
  };
}
