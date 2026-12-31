// Use case: everything an agent needs to write one section, and nothing else.

import { join } from 'node:path';
import {
  cssVarName,
  findComponent,
  formatTokenValue,
  iconPackageOf,
  type KitComponent,
  type KitStore,
  type LoadedKit,
} from '../../kit/index.ts';
import { type DraftOption, KitvasError, type SharedValue } from '../../shared/index.ts';
import { sharedComponents } from '../domain/layout.ts';
import { pascalCase, versionFolder } from '../domain/names.ts';
import type { Scene } from '../domain/scenes.ts';
import { DEFAULT_STATES, type States, StatesSchema } from '../domain/states.ts';
import type { DraftStore } from '../ports/draft-store.ts';
import { inspectLayout, sectionPaths } from './layout.ts';
import { readOptions } from './options.ts';
import { readScenes } from './scenes/scenes.ts';
import { readSharedValues } from './shared-values.ts';
import { type TailwindFiles, tailwindClasses, tailwindFacts } from './tailwind-facts.ts';
import { lockedIdsNow } from './view.ts';

/**
 * The kit's tokens as a context gives them: by group (the first segment of a token's path: `color`,
 * `space`, `radius`...), the name (`--kit-color-brand`) with its value as CSS reads it (`#0f7a52`).
 */
export type ContextTokens = Record<string, Record<string, string>>;

/** What a rework's makers see of the original; the checks module builds it from `before/`. */
export type SectionOriginal = {
  /** Absolute paths: `before/shots/<width>.png` for a page, `before/images/<file>` for images. */
  shots: string[];
  /** The parts of a tall shot, `before/shots/parts/<width>.partNN.png`, top first; [] when none. */
  parts: string[];
  /** The original's pictures that are saved in this version: what a section may show. */
  pictures: {
    file: string;
    near: string;
    alt?: string;
    natural: [number, number] | null;
    drawn: [number, number];
  }[];
  /**
   * Each width at which the original changes its layout: what changes there, and absolute paths of
   * its pictures one pixel under it, then at it. Absent when the widths were not measured.
   */
  widths?: { width: number; changes: object[]; shots: string[] }[];
};

/** A module of an earlier rework the project kept for this kit: how its card, row or panel is built. */
export type SectionPattern = {
  name: string;
  kind: 'repeated' | 'single';
  /** Absolute path of its picture. */
  picture: string;
  measures: object;
};

/** What the command hands in from the checks module, which this module does not read. */
export type SectionGiven = {
  original?: SectionOriginal | undefined;
  patterns?: SectionPattern[];
  /** The absolute path of each kit component's fresh preview, by the component's name. */
  previews?: ReadonlyMap<string, string>;
};

type ContextComponent = KitComponent & { preview?: string; sameProps?: Record<string, string[]> };

export type SectionContext = {
  draft: { slug: string; title: string; version: number };
  section: {
    id: string;
    component: string;
    purpose: string;
    components: string[];
    /** What the layout says of the section besides those two lines, as written; `''` for none. */
    details: string;
  };
  /** Every section of the screen in order, so the agent knows what is around its own. */
  outline: { id: string; purpose: string }[];
  /** The text of md/brief.md. */
  brief: string;
  states: States;
  /** The version's options (`src/json/options.json`); empty for none. */
  options: DraftOption[];
  /** The version's shared values (`src/json/shared.json`); empty for none. */
  sharedValues: SharedValue[];
  /** The scenes of the stage when this section is the one `scenes.json` names, else `[]`. */
  scenes: Scene[];
  kit: {
    id: string;
    /**
     * Catalog entries of the components this section may use; one with no reference image has the
     * absolute path of its `preview`, when a fresh one is on disk. A prop an earlier component has
     * word for word is a name in `sameProps`, under that component's.
     */
    components: ContextComponent[];
    /** The custom properties styles may use, with the value each one has. */
    tokens: ContextTokens;
    /** Reference images of the section's components that exist in the kit, absolute paths. */
    references: { component: string; example: string; path: string }[];
    /** Names of the kit's own icon component; empty when its icons come from a package. */
    icons: string[];
    /** The module a section imports the kit's icons from by name (`lucide-react`); null for none. */
    iconPackage: string | null;
    /** What a section imports from `@kit` besides the components: functions, hooks and parts. */
    helpers: { name: string; kind: string; description: string }[];
    /** The props every component with `styleProps` in its `styling` takes, listed once here. */
    styleProps: string[];
  };
  /** The text of the layout's `## shared` block; `''` when there is none. */
  shared: string;
  /**
   * How the kit is styled: `sheets` (the section's SCSS with `--kit-*` names) or `tailwind`
   * (utility classes of the kit's theme in `className`).
   */
  styling: 'sheets' | 'tailwind';
  /** Tailwind kits only: the version of the project's Tailwind and the prefix its classes carry. */
  tailwind?: { version: 3 | 4; prefix: string };
  /**
   * Tailwind kits only: what the kit's tokens map onto (`cssVars.map`): a theme variable, or a
   * theme path as its dot path (`colors.primary`).
   */
  classes?: string[];
  /** Absolute paths of the two files the agent writes. */
  files: { tsx: string; scss: string };
  /**
   * Spec 4d, goal 4: the ids of the section's elements the person locked, as this version names
   * them. The agent never changes a locked element.
   */
  locked: string[];
  /** A rework only: the original's shots, their parts and its saved pictures. */
  original?: SectionOriginal;
  /** The project's patterns for this kit; absent when it has none. */
  patterns?: SectionPattern[];
};

export function contextTokens(kit: LoadedKit): ContextTokens {
  const tokens: ContextTokens = {};
  for (const token of kit.tokens) {
    const group = token.path[0] ?? '';
    tokens[group] ??= {};
    tokens[group][cssVarName(token.path)] = formatTokenValue(token);
  }
  return tokens;
}

/**
 * The components with each prop in full at the first that has it, by name at the others, and with no
 * deprecated one.
 */
function listedOnce(components: KitComponent[]): ContextComponent[] {
  const holders = new Map<string, string>();
  return components.map((component) => {
    const same: Record<string, string[]> = {};
    const props = component.props.filter((prop) => {
      if (prop.deprecated === true) return false;
      const text = JSON.stringify(prop);
      const holder = holders.get(text);
      if (holder === undefined) holders.set(text, component.name);
      else same[holder] = [...(same[holder] ?? []), prop.name];
      return holder === undefined;
    });
    return { ...component, props, ...(Object.keys(same).length === 0 ? {} : { sameProps: same }) };
  });
}

/**
 * Writes the section's context to `<version>/build/context/<id>.json`, so the agent that writes the
 * section reads a file instead of a pasted copy. Returns the absolute path.
 */
export function saveSectionContext(
  store: DraftStore,
  kits: KitStore,
  slug: string,
  sectionId: string,
  files: TailwindFiles,
  given?: SectionGiven,
): { section: string; path: string } {
  const context = sectionContext(store, kits, slug, sectionId, files, given);
  // The id passed `sectionContext`, so it is a section id and cannot leave the folder.
  const rel = `${versionFolder(context.draft.version)}/build/context/${sectionId}.json`;
  store.writeText(slug, rel, `${JSON.stringify(context, null, 2)}\n`);
  return { section: sectionId, path: join(store.dir(slug), ...rel.split('/')) };
}

export function sectionContext(
  store: DraftStore,
  kits: KitStore,
  slug: string,
  sectionId: string,
  files: TailwindFiles,
  { original, patterns = [], previews }: SectionGiven = {},
): SectionContext {
  const { draft, version, base, kit, layout, issues } = inspectLayout(store, kits, slug);
  const first = issues[0];
  if (first) throw new KitvasError('DRAFT_INVALID', { slug, detail: first.path });
  const section = layout.sections.find((candidate) => candidate.id === sectionId);
  if (!section) throw new KitvasError('SECTION_NOT_FOUND', { slug, section: sectionId });

  const stage = readScenes(store, slug, base);
  const states = StatesSchema.safeParse(store.readJson(slug, `${base}/src/json/states.json`));
  const paths = sectionPaths(base, section.id);
  const icons = kit.kit.icons?.source === 'component' ? kit.kit.icons.names : [];
  const tailwind = kit.kit.runtime.styles.tailwind !== undefined;
  const styling: SectionContext['styling'] = tailwind ? 'tailwind' : 'sheets';
  const known = new Set(kit.kit.components.map(({ name }) => name));
  const names = new Set([...section.components, ...sharedComponents(layout.shared, known)]);
  const components = [...names].map((name) => findComponent(kit, name));
  // Only images that exist: a missing one must not send an agent to a path that is not there.
  const references = components.flatMap((component) =>
    component.examples.flatMap((example) =>
      example.reference !== undefined && kits.exists(kit.kit.id, example.reference)
        ? [
            {
              component: component.name,
              example: example.title,
              path: join(kit.dir, ...example.reference.split('/')),
            },
          ]
        : [],
    ),
  );
  const pictured = new Set(references.map(({ component }) => component));
  const shown = listedOnce(components).map((component) => {
    const preview = pictured.has(component.name) ? undefined : previews?.get(component.name);
    return preview === undefined ? component : { ...component, preview };
  });
  return {
    draft: { slug, title: draft.title, version },
    section: {
      id: section.id,
      component: pascalCase(section.id),
      purpose: section.purpose,
      components: section.components,
      details: section.details,
    },
    outline: layout.sections.map(({ id, purpose }) => ({ id, purpose })),
    brief: store.readText(slug, `${base}/md/brief.md`) ?? '',
    states: states.success ? states.data : DEFAULT_STATES,
    options: readOptions(store, slug, base),
    sharedValues: readSharedValues(store, slug, base),
    scenes: stage?.section === section.id ? stage.scenes : [],
    kit: {
      id: kit.kit.id,
      components: shown,
      tokens: contextTokens(kit),
      references,
      icons,
      iconPackage: iconPackageOf(kit.kit),
      helpers: kit.kit.helpers.map(({ name, kind, description }) => ({ name, kind, description })),
      styleProps: kit.kit.styleProps,
    },
    // An element id starts with its file: `sections/Hero:section/Button`.
    locked: lockedIdsNow(store, slug, version).filter((id) =>
      id.startsWith(`sections/${pascalCase(section.id)}:`),
    ),
    shared: layout.shared,
    ...(original === undefined ? {} : { original }),
    ...(patterns.length === 0 ? {} : { patterns }),
    styling,
    ...(tailwind
      ? {
          tailwind: tailwindFacts(files, store, slug, base, kit),
          classes: tailwindClasses(kit),
        }
      : {}),
    files: {
      tsx: join(store.dir(slug), ...paths.tsx.split('/')),
      scss: join(store.dir(slug), ...paths.scss.split('/')),
    },
  };
}
