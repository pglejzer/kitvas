// Use case: `kitvas rework pattern`. Keeps a module of a rework's original as a pattern of the
// project: its picture and measures in `.kitvas/additions/<kit>/patterns/`, for the makers of every
// later section. Nothing of a pattern goes into the kit or its hash.

import { join } from 'node:path';
import {
  type DraftStore,
  loadDraft,
  type SectionPattern,
  serializeJson,
} from '../../../drafts/index.ts';
import { ADDITIONS_DIR } from '../../../kit/index.ts';
import type { BuildFs } from '../../../render/index.ts';
import { KitvasError, type Translate, workspaceDir, z } from '../../../shared/index.ts';
import { BEFORE_DIR } from '../../domain/rework/before.ts';
import { ModuleMeasuresSchema, PageModuleSchema } from '../../domain/rework/modules.ts';
import { reworkBefore } from '../before.ts';

const PATTERNS_DIR = 'patterns';
const PATTERN_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const PatternSchema = z.strictObject({
  name: z.string().regex(PATTERN_NAME),
  kind: PageModuleSchema.shape.kind,
  measures: ModuleMeasuresSchema,
  /** The rework it was found in, and the page's address. */
  from: z.strictObject({ slug: z.string(), url: z.string().nullable() }),
});

export type SavePatternDeps = {
  drafts: DraftStore;
  /** The bytes of a file; `undefined` when it cannot be read. */
  readFile(path: string): Uint8Array | undefined;
  /** Writes a binary file at an absolute path, creating folders. */
  writeFile(path: string, bytes: Uint8Array): void;
  t: Translate;
};

export type SavePatternInput = {
  /** The folder kitvas runs in. */
  project: string;
  slug: string;
  /** The module's id in `before/modules.json`, `module-1`. */
  module: string;
  name: string;
};

/** What the project adds to a kit: `.kitvas/additions/<kit>/`. */
export const additionsDir = (project: string, kit: string): string =>
  join(workspaceDir(project), ADDITIONS_DIR, kit);

export function savePattern(
  deps: SavePatternDeps,
  input: SavePatternInput,
): { name: string; path: string } {
  const { project, slug, name } = input;
  const usage = (key: string, params: Record<string, string>) =>
    new KitvasError('USAGE', { detail: deps.t(key, params) });
  const { modules, source } = reworkBefore(deps.drafts, slug);
  const [first] = modules;
  if (first === undefined) throw usage('rework.pattern.none', { slug });
  const module = modules.find(({ id }) => id === input.module);
  if (module === undefined) {
    const ids = modules.map(({ id }) => id).join(', ');
    throw usage('rework.pattern.unknown', { slug, module: input.module, ids });
  }
  if (!PATTERN_NAME.test(name)) throw usage('rework.pattern.badName', { name });
  const kit = loadDraft(deps.drafts, slug).kit.id;
  const folder = join(additionsDir(project, kit), PATTERNS_DIR);
  const path = join(folder, `${name}.json`);
  if (deps.readFile(path) !== undefined) throw usage('rework.pattern.exists', { name, kit });

  const picture = deps.readFile(join(deps.drafts.dir(slug), BEFORE_DIR, module.picture));
  if (picture === undefined) {
    throw new KitvasError('DRAFT_INVALID', { slug, detail: `${BEFORE_DIR}/${module.picture}` });
  }
  const { kind, measures } = module;
  const pattern = serializeJson({ name, kind, measures, from: { slug, url: source.url } });
  deps.writeFile(join(folder, `${name}.png`), picture);
  deps.writeFile(path, new TextEncoder().encode(pattern));
  return { name, path };
}

/** The patterns of one kit in the project, by name; a file that does not read is left out. */
export function patternsOf(
  additions: string,
  files: Pick<BuildFs, 'exists' | 'listFiles' | 'readText'>,
): SectionPattern[] {
  const folder = join(additions, PATTERNS_DIR);
  return files
    .listFiles(folder)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => {
      const picture = join(
        folder,
        file.replace(/\.json$/, () => '.png'),
      );
      const read = readPattern(files.readText(join(folder, file)) ?? '');
      if (read === undefined || !files.exists(picture)) return [];
      return [{ name: read.name, kind: read.kind, picture, measures: read.measures }];
    });
}

function readPattern(text: string) {
  try {
    return PatternSchema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}
