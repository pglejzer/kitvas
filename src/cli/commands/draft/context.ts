// `kitvas context <slug> --section <id>`: what an agent needs to write one section. A craft draft
// has no sections: `kitvas context <slug>` answers what the sketcher needs for its sketches.

import { join } from 'node:path';
import {
  additionsDir,
  originalOf,
  PREVIEWS_DIR,
  patternsOf,
  readPreviews,
} from '../../../checks/index.ts';
import {
  type CraftContext,
  craftContext,
  type DraftStore,
  loadDraft,
  type SectionContext,
  type SectionGiven,
  saveCraftContext,
  saveSectionContext,
  sectionContext,
  type TailwindFiles,
} from '../../../drafts/index.ts';
import type { CatalogKeyDeps } from '../../../render/index.ts';
import { catalogDir, KitvasError } from '../../../shared/index.ts';
import { type Command, defineCommand } from '../../registry.ts';
import { type DraftDeps, openDrafts, slugAt } from './draft.ts';

/** A context also reads the project: the kit's catalog build and previews, the installed Tailwind. */
export type ContextDeps = DraftDeps & {
  projectFiles: TailwindFiles;
  catalog: Pick<CatalogKeyDeps, 'fs' | 'runtimeFiles'>;
};

/** `section` is absent for the context of a craft draft. */
type Saved = { section?: string; path: string };
type ContextData = SectionContext | CraftContext | Saved;

// A context has no top-level `path`, so the key tells the two answers apart.
const isSaved = (data: ContextData): data is Saved => 'path' in data;

/** What a section's makers get from the checks module: the original, the patterns, the previews. */
function givenOf(
  deps: ContextDeps,
  drafts: DraftStore,
  project: string,
  slug: string,
): SectionGiven {
  const kit = loadDraft(drafts, slug).kit.id;
  const { stamp, fresh } = readPreviews({ kits: deps.kits, ...deps.catalog }, kit, project);
  const previews =
    stamp !== undefined && fresh
      ? Object.entries(stamp.components).map(([name, file]): [string, string] => [
          name,
          join(catalogDir(project, kit), PREVIEWS_DIR, stamp.folder, file),
        ])
      : [];
  return {
    original: originalOf(drafts, slug),
    patterns: patternsOf(additionsDir(project, kit), deps.catalog.fs),
    previews: new Map(previews),
  };
}

export function createContextCommand(deps: ContextDeps): Command {
  return defineCommand<ContextData>({
    name: 'context',
    summary: 'command.context.summary',
    run(ctx) {
      const drafts = openDrafts(deps, ctx);
      const slug = slugAt(ctx, 0);
      const files = deps.projectFiles;
      const section = ctx.flags.section;
      if (section) {
        const given = givenOf(deps, drafts, ctx.cwd, slug);
        if (ctx.flags.save) {
          return saveSectionContext(drafts, deps.kits, slug, section, files, given);
        }
        return sectionContext(drafts, deps.kits, slug, section, files, given);
      }
      if (loadDraft(drafts, slug).kind !== 'craft') {
        throw new KitvasError('USAGE', { detail: ctx.t('drafts.usage.section') });
      }
      if (ctx.flags.save) return saveCraftContext(drafts, deps.kits, slug, files);
      return craftContext(drafts, deps.kits, slug, files);
    },
    // The context is data for an agent: without --json it is printed as readable JSON.
    render(data, t) {
      if (!isSaved(data)) return JSON.stringify(data, null, 2);
      return data.section === undefined
        ? t('context.savedCraft', { path: data.path })
        : t('context.saved', { section: data.section, path: data.path });
    },
  });
}
