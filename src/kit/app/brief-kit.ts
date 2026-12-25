// Use case: `kit brief`, the briefs for the agents that fill what the compiler left open in a
// package `code` kit (ADR 0112). It compiles in memory and writes nothing but `briefs/`.

import { join } from 'node:path';
import type { CompiledComponent } from '../../compile/index.ts';
import { KitvasError } from '../../shared/index.ts';
import { type BriefPart, briefText } from '../domain/brief-text.ts';
import {
  compiledEntry,
  filledFrom,
  isPublic,
  memberNames,
  valueCounts,
} from '../domain/compiled-entry.ts';
import { exampleKey, parseKit, parseKitSource } from '../domain/contract.ts';
import { parseReference, REFERENCE_FILE } from '../domain/reference.ts';
import type { KitFiles } from '../ports/kit-store.ts';
import {
  assertNames,
  type CompileKitDeps,
  compilePackageKit,
  isSkeleton,
  kitFolderOf,
} from './compile-kit.ts';
import { loadKit } from './load-kit.ts';

/** A line of a verify: `advice` says what could not be compared, and is no agent's work. */
type IssueLine = { path: string; message: string; advice: boolean };

/**
 * A record of `kit verify`: the hash of the kit it checked, when, the components it ran when it ran
 * only some, whether its `original` step ran, and each issue as a sentence.
 */
type VerifyRecord = {
  hash: string;
  at: string;
  only?: string[];
  original: boolean;
  issues: IssueLine[];
};

export type BriefKitDeps = CompileKitDeps & {
  /** The kit's verify records: its last whole run and its last run of named components, if any. */
  verified(id: string): VerifyRecord[];
};

export type BriefReport = {
  briefs: { path: string; names: string[]; members: number }[];
  /**
   * The components that pass `original` with no agent: done or behaviour, every example drawn, no
   * issue in the newest fresh record that ran them, whose `original` step ran. Null when no record
   * compared a component of the kit as it is with its originals.
   */
  passing: string[] | null;
  /** The components for the hand-written flow, each with why the compiler leaves it to an agent. */
  notCompiled: { name: string; why: string }[];
};

/** At most this many components in one brief. */
const PER_BRIEF = 6;

/** The component an issue's path names: `components.Button…`, or its place, `components.1…`. */
const COMPONENT_AT = /^components\.([^.]+)/;

/**
 * For each component the newest record that speaks for it, with the component's issues alone: one
 * that checked the kit as it is now and ran it (no `only`, or `only` names it). A component no such
 * record ran is not in the map.
 */
function freshRecords(deps: BriefKitDeps, id: string): Map<string, VerifyRecord> {
  const found = new Map<string, VerifyRecord>();
  const records = deps.verified(id);
  // No record, no reading of the kit: a kit that does not load yet still gets its briefs.
  if (records.length === 0) return found;
  const loaded = loadKit(deps.kits, id);
  const fresh = records.filter((record) => record.hash === loaded.hash);
  fresh.sort((a, b) => b.at.localeCompare(a.at));
  const names = loaded.kit.components.map((component) => component.name);
  const nameAt = (path: string): string | undefined => {
    const at = COMPONENT_AT.exec(path)?.[1];
    return at !== undefined && /^\d+$/.test(at) ? names[Number(at)] : at;
  };
  for (const name of names) {
    const record = fresh.find((one) => one.only === undefined || one.only.includes(name));
    if (record !== undefined)
      found.set(name, {
        ...record,
        issues: record.issues.filter((issue) => nameAt(issue.path) === name),
      });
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

/** Why the examples of a component the compiler drew no original of are not compared. */
const undrawnWhy = (one: CompiledComponent): string => {
  const undrawn = one.examples.filter((each) => each.original === null);
  return [...new Set(undrawn.map((each) => each.notCompared))].join('; ');
};

/**
 * The `held` components the fresh records found no issue in, of those `drawn` holds; null when no
 * record compared any. A record whose `original` step did not run found no issue because it
 * compared nothing.
 */
function passingOf<T extends { name: string }>(
  verified: Map<string, VerifyRecord>,
  held: T[],
  drawn: (one: T) => boolean,
): string[] | null {
  const compared = new Map([...verified].filter(([, last]) => last.original));
  if (compared.size === 0) return null;
  return held
    .filter((one) => drawn(one) && compared.get(one.name)?.issues.length === 0)
    .map((one) => one.name);
}

/** A kit that runs its source's own code holds nothing for an agent: no brief, and what passed. */
function ownCode(
  deps: BriefKitDeps,
  id: string,
  files: KitFiles,
  names: readonly string[] | undefined,
): BriefReport {
  const { components } = parseKit(files.kitJson, id);
  if (names !== undefined) assertNames(components, id, names);
  deps.kitWriter.remove(id, 'briefs');
  const passing = passingOf(freshRecords(deps, id), components, (one) =>
    one.examples.every((each) => each.original !== undefined),
  );
  return { briefs: [], passing, notCompiled: [] };
}

/**
 * Writes `briefs/<n>.md` for the compiled components with an entry and an open member: by default
 * those whose behaviour file is a skeleton, whose values hold a fill marker, or that a fresh verify
 * found an issue in; with `names`, those named. `briefs/` is emptied first. KIT_NOT_FOUND and
 * KIT_SOURCE_INVALID as `compileKit`. The kit of a Vue package or folder gets none.
 */
export async function briefKit(
  deps: BriefKitDeps,
  id: string,
  names?: readonly string[],
): Promise<BriefReport> {
  const own = deps.kits.read(id);
  if (own === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const source = parseKitSource(own.kitJson, id);
  if (
    source.type === 'code' &&
    (source.runs !== undefined ||
      (source.package !== undefined &&
        own.project !== undefined &&
        deps.compiler.vue(own.project, source.package) !== undefined))
  )
    return ownCode(deps, id, own, names);
  const { files, project, compiled } = await compilePackageKit(deps, id);
  if (names !== undefined) assertNames([...compiled.components, ...compiled.failed], id, names);
  const kitFolder = kitFolderOf(files, project);
  const compiledText = new Map(compiled.files.map((file) => [file.path, file.text]));
  /** A kit file as an agent left it, or as the compiler would write it. */
  const textOf = (path: string): string | undefined =>
    deps.kitWriter.readText(id, path) ?? compiledText.get(path);
  const verified = freshRecords(deps, id);

  // Only the keys of the behaviour file are members an agent can write.
  const onlyMembers = (one: CompiledComponent): CompiledComponent => {
    const keys = memberNames(compiledText.get(`components/${one.name}.behaviour.ts`) ?? '');
    return { ...one, open: one.open.filter((entry) => keys.includes(entry.name)) };
  };
  const withEntry = compiled.components
    .filter((one) => compiledEntry(compiled, one, kitFolder) !== undefined)
    .map(onlyMembers);
  // What the fresh skeleton names, with the agent's values: a file the compile gives no more is
  // asked of no one.
  const valuesOf = (one: CompiledComponent): string | undefined => {
    const path = `components/${one.name}.values.json`;
    const fresh = compiledText.get(path);
    const disk = deps.kitWriter.readText(id, path);
    return fresh === undefined || disk === undefined ? fresh : filledFrom(fresh, disk);
  };
  const record = parseReference(deps.kitWriter.readText(id, REFERENCE_FILE));
  /** The examples of a component the package drew, by title, with what its render measured. */
  const drawnOf = (one: CompiledComponent): BriefPart['drawn'] =>
    Object.fromEntries(
      one.examples.flatMap((each, index) => {
        const drawn = record?.examples[exampleKey(one.name, index)];
        return drawn?.by === 'package' ? [[each.title, drawn.values]] : [];
      }),
    );
  /** What the last verify found in a component for an agent to mend. */
  const findings = (one: CompiledComponent): IssueLine[] =>
    (verified.get(one.name)?.issues ?? []).filter((issue) => !issue.advice);
  const isOpen = (one: CompiledComponent): boolean => {
    const behaviour = textOf(`components/${one.name}.behaviour.ts`);
    const values = valuesOf(one);
    const counts = values === undefined ? undefined : valueCounts(values);
    return (
      (behaviour !== undefined && isSkeleton(behaviour)) ||
      (values !== undefined && (counts === undefined || counts.open > 0)) ||
      findings(one).length > 0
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
      issues: findings(one),
      drawn: drawnOf(one),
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

  const passing = passingOf(
    verified,
    withEntry,
    (one) =>
      (one.state === 'done' || one.state === 'behaviour') &&
      one.examples.every((each) => each.original !== null || each.title in drawnOf(one)),
  );
  const notCompiled = compiled.components
    .filter((one) => isPublic(one) && one.state === 'not-compiled')
    .map((one) => ({ name: one.name, why: one.why ?? '' }));
  // Not done, an example with no original and no member an agent can write: no brief can mend it.
  const unwritable = withEntry
    .filter(
      (one) =>
        one.state !== 'done' &&
        one.open.length === 0 &&
        one.examples.some((each) => each.original === null),
    )
    .map((one) => ({ name: one.name, why: undrawnWhy(one) }));
  // A component left out as failed has no view either: it goes to the same hand-written flow.
  return { briefs, passing, notCompiled: [...notCompiled, ...compiled.failed, ...unwritable] };
}
