// What the editor reads before the first edit (plan 13, task D2): the version it edits, the open
// session, whether styles can be written, the files' ETags, the kit's tokens and the board's things.

import {
  type DraftStore,
  editSession,
  latestVersion,
  loadDraft,
  parseBoard,
  versionFolder,
} from '../../drafts/index.ts';
import {
  cssVarName,
  formatTokenValue,
  iconImports,
  iconPackageOf,
  type KitComponent,
  type KitStore,
  type LoadedKit,
  loadKit,
} from '../../kit/index.ts';
import {
  BOARD_FILE,
  KitvasError,
  readTailwindFile,
  type TailwindTheme,
  type Thing,
} from '../../shared/index.ts';
import { TOKEN_VAR } from '../domain/ops.ts';
import { themeKeyOf } from '../domain/style/theme-keys.ts';
import type { TokenOption } from '../domain/types.ts';
import { sourceFiles } from './structure/section-files.ts';

export type EditStateDeps = {
  drafts: DraftStore;
  kits: KitStore;
  /** The ETag of a file's text, as the studio's API writes it. */
  etag(text: string): string;
};

/** The same shape as the studio's `EditStateSchema` (`src/studio/api/edit/edit-schemas.ts`). */
export type EditStateView = {
  slug: string;
  version: number;
  session: { version: number; startedAt: string } | null;
  format: 'scss' | 'tailwind';
  etags: Record<string, string>;
  tokens: TokenOption[];
  things: Thing[];
};

/**
 * The draft's kit with the project's additions, or `null` when it cannot be read. The editor still
 * edits props and text of a draft whose kit is gone; it only has no tokens and no catalog then.
 */
export function editKit(kits: KitStore, id: string): LoadedKit | null {
  try {
    return loadKit(kits, id);
  } catch (error) {
    if (error instanceof KitvasError) return null;
    throw error;
  }
}

/** The component names of a kit (the project's additions and the icon component included). */
export function kitNames(loaded: LoadedKit | null): ReadonlySet<string> {
  const names = new Set([
    ...(loaded?.kit.components.map((component) => component.name) ?? []),
    ...(loaded?.kit.helpers.map((helper) => helper.name) ?? []),
  ]);
  const icons = loaded?.kit.icons;
  if (icons?.source === 'component') names.add(icons.component);
  return names;
}

/**
 * The icons the kit's own examples import by name from its icon package, and that package: what an
 * inserted example needs imported besides `@kit`. Null for a kit whose icons come from no package.
 */
export function kitIcons(
  loaded: LoadedKit | null,
): { from: string; names: ReadonlySet<string> } | null {
  const from = loaded === null ? null : iconPackageOf(loaded.kit);
  if (loaded === null || from === null) return null;
  const names = loaded.kit.components.flatMap((component) =>
    component.examples.flatMap((example) => iconImports(loaded.kit, example.imports)),
  );
  return { from, names: new Set(names) };
}

/** `Card.Header` is the part `Header` of `Card`: the catalog entry is `Card`. */
export function catalogComponent(kit: LoadedKit | null, tag: string): KitComponent | null {
  const name = tag.split('.')[0] ?? tag;
  if (!/^[A-Z]/.test(name)) return null;
  return kit?.kit.components.find((component) => component.name === name) ?? null;
}

/**
 * The kit's tokens as the pickers offer them: `--kit-space-12`, `space.12`, `12px`, and the theme
 * key a Tailwind kit maps one onto (`utility`, from `css-var-map.json`). A map value that a theme
 * variable of the version's Tailwind only points at is read as that variable (`aliases`:
 * `--primary` is `--color-primary`, so `bg-primary`).
 */
export function tokenOptions(
  kit: LoadedKit | null,
  tailwind: TailwindTheme | null = null,
): TokenOption[] {
  if (kit === null) return [];
  const added = new Set(kit.addedTokens);
  const { cssVarMap } = kit;
  const aliases = tailwind?.aliases ?? {};
  return (
    kit.tokens
      .flatMap((token): TokenOption[] => {
        // The editor writes no shadow and no easing, so their tokens are offered nowhere.
        if (token.type === 'shadow' || token.type === 'cubicBezier') return [];
        const path = token.path.join('.');
        const mapped = Object.hasOwn(cssVarMap, path) ? cssVarMap[path] : undefined;
        const aliased = mapped !== undefined && Object.hasOwn(aliases, mapped);
        const native = aliased ? aliases[mapped] : mapped;
        const utility = native === undefined ? undefined : themeKeyOf(native);
        return [
          {
            var: cssVarName(token.path),
            path,
            type: token.type,
            css: formatTokenValue(token),
            added: added.has(path),
            ...(utility === undefined ? {} : { utility }),
          },
        ];
      })
      // A name too long for an edit operation could never be written, so it is not offered.
      .filter((option) => TOKEN_VAR.test(option.var))
  );
}

/**
 * The project's Tailwind facts a version's classes are read and written by: those its last build
 * reported (`tailwind.json`), else those of the version it was copied from, as a version the
 * editor just started has no build yet; `null` when neither has them.
 */
export function versionTailwind(
  drafts: DraftStore,
  slug: string,
  version: number,
): TailwindTheme | null {
  const read = (file: string): string | undefined => drafts.readText(slug, file);
  for (const at of [version, version - 1]) {
    const file = at < 1 ? undefined : readTailwindFile(read, versionFolder(at));
    if (file !== undefined) return file.theme;
  }
  return null;
}

/** Tailwind drafts keep their styles in utility classes: read-only in 4a (spec decision 9). */
export const styleFormat = (kit: LoadedKit | null): 'scss' | 'tailwind' =>
  kit?.kit.runtime.styles.tailwind === undefined ? 'scss' : 'tailwind';

export function editState(deps: EditStateDeps, slug: string): EditStateView {
  const draft = loadDraft(deps.drafts, slug);
  const version = latestVersion(draft);
  const kit = editKit(deps.kits, draft.kit.id);
  const format = styleFormat(kit);
  const base = versionFolder(version);
  const etags: Record<string, string> = {};
  for (const file of sourceFiles(deps.drafts, slug, version)) {
    const text = deps.drafts.readText(slug, `${base}/${file}`);
    if (text !== undefined) etags[file] = deps.etag(text);
  }
  // The board file too (plan 30): its things, under the ETag of the text they were read from, so
  // a page follows a board another writer changed and knows an undo that brings the file back.
  const board = deps.drafts.readText(slug, `${base}/${BOARD_FILE}`);
  if (board !== undefined) etags[BOARD_FILE] = deps.etag(board);
  // The tokens' classes are those of the project's Tailwind, as the inspect answer reads them.
  const tailwind = format === 'tailwind' ? versionTailwind(deps.drafts, slug, version) : null;
  return {
    slug,
    version,
    session: editSession(draft),
    format,
    etags,
    tokens: tokenOptions(kit, tailwind),
    things: parseBoard(board).things,
  };
}
