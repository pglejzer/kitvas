// The files an agent or a skill reads stay within a budget, so a rule added to them
// costs a rule taken out (ADR 0110). A budget is raised only by changing its number here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';
import { listFiles } from '../helpers/architecture.ts';

/** Characters of each rules file, with line endings counted as one. Set on 2026-12-01. */
const BUDGETS: Record<string, number> = {
  'agents/fitter.md': 2880,
  'agents/learner.md': 3917,
  'agents/maker.md': 4215,
  'agents/patcher.md': 3150,
  'agents/scout.md': 1982,
  'agents/sketcher.md': 4671,
  'agents/tailor.md': 4385,
  'reference/anti-slop.md': 7136,
  'reference/compose-options.md': 1103,
  'reference/compose-rework.md': 1178,
  'reference/compose.md': 10484,
  'reference/controls.md': 8699,
  'reference/craft.md': 9185,
  'reference/findings.md': 9530,
  'reference/handoff-code.md': 9949,
  'reference/handoff-figma.md': 5791,
  'reference/learn-base.md': 9210,
  'reference/learn-fixes.md': 1179,
  'reference/learn-project.md': 2116,
  'reference/learn-tailwind.md': 2193,
  'reference/learn.md': 9494,
  'reference/scout.md': 2104,
  'reference/write-kit-base.md': 1581,
  'reference/write-kit-code-fixes.md': 1426,
  'reference/write-kit-code.md': 12290,
  'reference/write-kit-images.md': 1987,
  'reference/write-kit.md': 7507,
  'skills/compose/SKILL.md': 13830,
  'skills/compose/kit-lacks.md': 1864,
  'skills/craft/SKILL.md': 18162,
  'skills/edit/SKILL.md': 7615,
  'skills/handoff/SKILL.md': 2243,
  'skills/handoff/code.md': 8464,
  'skills/handoff/figma.md': 3366,
  'skills/kit/SKILL.md': 6207,
  'skills/learn/SKILL.md': 12844,
  'skills/learn/compiled.md': 4865,
  'skills/learn/written.md': 5410,
  'skills/rework/SKILL.md': 16267,
};

const RULES = /^(reference\/[^/]+\.md|skills\/[^/]+\/[^/]+\.md|agents\/[^/]+\.md)$/;
const rulesFiles = (): string[] =>
  ['reference', 'skills', 'agents']
    .flatMap((dir) => listFiles(PLUGIN_ROOT, dir))
    .filter((path) => RULES.test(path));
const size = (path: string): number =>
  readFileSync(join(PLUGIN_ROOT, path), 'utf8').replaceAll('\r\n', '\n').length;

test('every rules file has a budget', () => {
  assert.deepEqual(
    rulesFiles().filter((path) => BUDGETS[path] === undefined),
    [],
  );
});

test('no rules file is over its budget', () => {
  const over = rulesFiles().flatMap((path) => {
    const budget = BUDGETS[path];
    const now = size(path);
    return budget !== undefined && now > budget
      ? [`${path}: ${now} characters, budget ${budget}`]
      : [];
  });
  assert.deepEqual(over, []);
});
