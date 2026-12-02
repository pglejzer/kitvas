// Use case: `kit brief`, the briefs for the agents that fill what the compiler left open in a
// package `code` kit (ADR 0112). It compiles in memory and writes nothing but `briefs/`.

import { join } from 'node:path';
import type { CompiledComponent } from '../../compile/index.ts';
import { type BriefPart, briefText } from '../domain/brief-text.ts';
import {
  compiledEntry,
  isPublic,
  memberNames,
  valueCounts,
  withMissing,
} from '../domain/compiled-entry.ts';
import { type CompileKitDeps, compilePackageKit, isSkeleton, kitFolderOf } from './compile-kit.ts';
import { loadKit } from './load-kit.ts';

type IssueLine = { path: string; message: string };

export type BriefKitDeps = CompileKitDeps & {
  /** The kit's last verify: the hash it checked and each issue as a sentence; undefined for none. */
  verified(id: string): { hash: string; issues: IssueLine[] } | undefined;
};

export type BriefReport = {
  briefs: { path: string; names: string[]; members: number }[];
  /**
   * The components that pass `original` with no agent: done or behaviour, every example drawn, no
   * issue in a fresh verify. Null when there is no verify of the kit as it is now.
   */
  passing: string[] | null;
  notCompiled: string[];
};

/** At most this many components in one brief. */
const PER_BRIEF = 6;

/** The component an issue's path names: `components.Button…`, or its place, `components.1…`. */
const COMPONENT_AT = /^components\.([^.]+)/;

/** The issues of the kit's last verify by component, when that verify checked the kit as it is now. */
function freshIssues(deps: BriefKitDeps, id: string): Map<string, IssueLine[]> | undefined {
  const last = deps.verified(id);
  if (last === undefined) return undefined;
  const loaded = loadKit(deps.kits, id);
  if (last.hash !== loaded.hash) return undefined;
  const names = loaded.kit.components.map((component) => component.name);
  const found = new Map<string, IssueLine[]>();
  for (const issue of last.issues) {
    const at = COMPONENT_AT.exec(issue.path)?.[1];
    const name = at !== undefined && /^\d+$/.test(at) ? names[Number(at)] : at;
    if (name !== undefined) found.set(name, [...(found.get(name) ?? []), issue]);
  }
  return found;
}

/** The components of one package file stand together, files in IR order, at most six to a brief. */
function grouped(components: CompiledComponent[]): CompiledComponent[][] {
  const byFile = new Map<string, CompiledComponent[]>();
  for (const one of components) byFile.set(one.file, [...(byFile.get(one.file) ?? []), one]);
  const briefs: CompiledComponent[][] = [];
  for (const group of byFile.values()) {
    for (let at = 0; at < group.length; at += PER_BRIEF) {
      const chunk = group.slice(at, at + PER_BRIEF);
      const last = briefs.at(-1);
      if (last !== undefined && last.length + chunk.length <= PER_BRIEF) last.push(...chunk);
      else briefs.push(chunk);
    }
  }
  return briefs;
}

const memberCount = (one: CompiledComponent): number =>
  new Set(one.open.map((entry) => entry.name)).size;

/**
 * Writes `briefs/<n>.md` for the compiled components with an entry and an open member: by default
 * those whose behaviour file is a skeleton, whose values hold a `null`, or that a fresh verify
 * found an issue in; with `names`, those named. `briefs/` is emptied first. KIT_NOT_FOUND and
 * KIT_SOURCE_INVALID as `compileKit`.
 */
export async function briefKit(
  deps: BriefKitDeps,
  id: string,
  names?: readonly string[],
): Promise<BriefReport> {
  const { files, project, compiled } = await compilePackageKit(deps, id);
  const kitFolder = kitFolderOf(files, project);
  const compiledText = new Map(compiled.files.map((file) => [file.path, file.text]));
  /** A kit file as an agent left it, or as the compiler would write it. */
  const textOf = (path: string): string | undefined =>
    deps.kitWriter.readText(id, path) ?? compiledText.get(path);
  const issues = freshIssues(deps, id);

  // Only the keys of the behaviour file are members an agent can write.
  const onlyMembers = (one: CompiledComponent): CompiledComponent => {
    const keys = memberNames(compiledText.get(`components/${one.name}.behaviour.ts`) ?? '');
    return { ...one, open: one.open.filter((entry) => keys.includes(entry.name)) };
  };
  const withEntry = compiled.components
    .filter((one) => compiledEntry(compiled, one, kitFolder) !== undefined)
    .map(onlyMembers);
  // The file as the agent left it, with each member the fresh skeleton names and it lacks as null.
  const valuesOf = (one: CompiledComponent): string | undefined => {
    const path = `components/${one.name}.values.json`;
    const disk = deps.kitWriter.readText(id, path);
    return disk === undefined ? compiledText.get(path) : withMissing(compiledText.get(path), disk);
  };
  const isOpen = (one: CompiledComponent): boolean => {
    const behaviour = textOf(`components/${one.name}.behaviour.ts`);
    const values = valuesOf(one);
    const counts = values === undefined ? undefined : valueCounts(values);
    return (
      (behaviour !== undefined && isSkeleton(behaviour)) ||
      (values !== undefined && (counts === undefined || counts.open > 0)) ||
      issues?.has(one.name) === true
    );
  };
  const chosen = withEntry.filter(
    (one) => one.open.length > 0 && (names === undefined ? isOpen(one) : names.includes(one.name)),
  );

  deps.kitWriter.remove(id, 'briefs');
  const briefs = grouped(chosen).map((group, index) => {
    const n = index + 1;
    const parts: BriefPart[] = group.map((one) => ({
      component: one,
      values: valuesOf(one),
      issues: issues?.get(one.name) ?? [],
    }));
    const text = briefText({
      n,
      packageDir: compiled.dir,
      dir: files.dir,
      source: compiled.source,
      parts,
    });
    deps.kitWriter.writeText(id, `briefs/${n}.md`, text);
    return {
      path: join(files.dir, 'briefs', `${n}.md`),
      names: group.map((one) => one.name),
      members: group.reduce((sum, one) => sum + memberCount(one), 0),
    };
  });

  const passing =
    issues === undefined
      ? null
      : withEntry
          .filter(
            (one) =>
              (one.state === 'done' || one.state === 'behaviour') &&
              one.examples.every((each) => each.original !== null) &&
              !issues.has(one.name),
          )
          .map((one) => one.name);
  const notCompiled = compiled.components
    .filter((one) => isPublic(one) && one.state === 'not-compiled')
    .map((one) => one.name);
  // A component left out as failed has no view either: it goes to the same hand-written flow.
  return {
    briefs,
    passing,
    notCompiled: [...notCompiled, ...compiled.failed.map((one) => one.name)],
  };
}
