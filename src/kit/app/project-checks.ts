// Use case: check a project kit against the project on disk. `loadKit` stays pure; these run in
// `kit check` and in the schema step of `kit verify`.

import type { KitIssue } from '../domain/issues.ts';
import {
  importTargets,
  isOwnPackageStyle,
  isProjectKit,
  majorVersion,
  packageOf,
  REACT_PACKAGES,
  sourceFolder,
} from '../domain/sources.ts';
import type { ProjectFiles } from '../ports/project-files.ts';
import { type LoadedKit, ownKit } from './load-kit.ts';

/** The oldest React whose APIs kitvas's runtime uses (createRoot, flushSync). */
const OLDEST_REACT = 18;

/**
 * The disk checks of a project kit: every project path it names exists and stays inside the project
 * (a symlink may lead out), every package it imports is installed, and the project's React, when it
 * has one, is 18 or later. Each path and package is reported once, at its first place. [] for a
 * built-in kit.
 */
export function projectIssues(files: ProjectFiles, loaded: LoadedKit): KitIssue[] {
  // The project's additions import their own files, never the project's paths or packages.
  const kit = ownKit(loaded);
  if (!isProjectKit(kit)) return [];
  const issues: KitIssue[] = [];
  const seenPaths = new Set<string>();
  const seenPackages = new Set<string>();

  const checkPath = (path: string, at: string, shown = path): void => {
    if (seenPaths.has(path)) return;
    seenPaths.add(path);
    if (!files.exists(path)) {
      issues.push({ path: at, key: 'kitIssue.fileMissing', params: { file: shown } });
    } else if (!files.realInside(path)) {
      issues.push({ path: at, key: 'kitIssue.pathOutside', params: { path } });
    }
  };
  const checkPackage = (specifier: string, at: string): void => {
    const name = packageOf(specifier);
    if (seenPackages.has(name)) return;
    seenPackages.add(name);
    if (files.packageVersion(name) === undefined) {
      issues.push({ path: at, key: 'kitIssue.packageMissing', params: { name } });
    }
  };

  // A `repo` kit names a folder, an `npm` kit a package, a `code` kit one of the two.
  const { source } = kit;
  if ('path' in source && source.path !== undefined) {
    const { root, path } = source;
    checkPath(path, 'source.path', sourceFolder({ root, path }));
  }
  if ('package' in source && source.package !== undefined) {
    checkPackage(source.package, 'source.package');
  }
  const tailwind = kit.runtime.styles.tailwind;
  if (tailwind) checkPath(tailwind.entry, 'runtime.styles.tailwind.entry');
  // A style file of the package a kit was compiled from is not looked for: the package is checked
  // above, and the bundle of the `imports` step names a file that is not there.
  for (const target of importTargets(kit)) {
    if (target.kind === 'package') checkPackage(target.from, target.at);
    else if (target.kind === 'project' && !isOwnPackageStyle(kit, target.from)) {
      checkPath(target.from, target.at);
    }
  }
  // A package the kit declares for its own code (a compiled kit's carried files import them), at
  // its own place only when no import above named it.
  kit.runtime.packages.forEach(({ name }, index) => {
    if (!REACT_PACKAGES.includes(name)) checkPackage(name, `runtime.packages.${index}`);
  });

  const react = files.packageVersion('react');
  const major = react === undefined ? undefined : majorVersion(react);
  if (react !== undefined && major !== undefined && major < OLDEST_REACT) {
    issues.push({ path: 'framework', key: 'kitIssue.reactTooOld', params: { version: react } });
  }
  return issues;
}
