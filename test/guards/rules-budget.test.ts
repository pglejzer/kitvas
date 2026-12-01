// The files an agent or a skill reads in every run stay within a budget, so a rule added to them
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
  'agents/learner.md': 3608,
  'agents/maker.md': 4045,
  'agents/patcher.md': 3150,
  'agents/scout.md': 1982,
  'agents/sketcher.md': 4671,
  'agents/tailor.md': 3972,
  'reference/anti-slop.md': 7136,
  'reference/compose.md': 12613,
  'reference/controls.md': 8699,
  'reference/craft.md': 9185,
  'reference/findings.md': 9530,
  'reference/handoff-code.md': 9949,
  'reference/handoff-figma.md': 5791,
  'reference/learn.md': 22385,
  'reference/scout.md': 2104,
  'reference/write-kit-code.md': 13231,
  'reference/write-kit.md': 10814,
  'skills/compose/SKILL.md': 15164,
  'skills/craft/SKILL.md': 17756,
  'skills/edit/SKILL.md': 7611,
  'skills/handoff/SKILL.md': 13437,
  'skills/kit/SKILL.md': 5632,
  'skills/learn/SKILL.md': 17685,
  'skills/rework/SKILL.md': 16217,
};

const RULES = /^(reference\/[^/]+\.md|skills\/[^/]+\/SKILL\.md|agents\/[^/]+\.md)$/;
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
