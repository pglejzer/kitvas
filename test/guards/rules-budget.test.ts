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
  'agents/critic.md': 1428,
  'agents/fitter.md': 2941,
  'agents/learner.md': 3858,
  'agents/maker.md': 4335,
  'agents/patcher.md': 3150,
  'agents/scout.md': 1982,
  'agents/sketcher.md': 4036,
  'agents/tailor.md': 4385,
  'reference/anti-slop.md': 9259,
  'reference/app-screens.md': 5114,
  'reference/compose-look.md': 1923,
  'reference/compose-options.md': 1103,
  'reference/compose-rework.md': 3263,
  'reference/compose.md': 12517,
  'reference/compositions.md': 10111,
  'reference/controls.md': 9164,
  'reference/craft-marks.md': 4927,
  'reference/craft.md': 9232,
  'reference/critic.md': 6200,
  'reference/editor-agent.md': 6900,
  'reference/editor-team.md': 3000,
  'reference/findings.md': 9533,
  'reference/handoff-code.md': 11810,
  'reference/handoff-figma.md': 5791,
  'reference/hosts.md': 1600,
  'reference/learn-base.md': 9210,
  'reference/learn-fixes.md': 1179,
  'reference/learn-project.md': 2116,
  'reference/learn-tailwind.md': 2193,
  'reference/learn.md': 7547,
  'reference/scout.md': 2316,
  'reference/shop-screens.md': 6818,
  'reference/showpiece.md': 6600,
  'reference/write-kit-base.md': 2440,
  'reference/write-kit-code-fixes.md': 1426,
  'reference/write-kit-code-packages.md': 1868,
  'reference/write-kit-code.md': 12462,
  'reference/write-kit-images.md': 1987,
  'reference/write-kit.md': 8320,
  'skills/compose/directions.md': 7805,
  'skills/compose/looks.md': 7185,
  'skills/compose/SKILL.md': 19840,
  'skills/compose/critic.md': 6780,
  'skills/compose/flow.md': 2170,
  'skills/compose/kit-lacks.md': 2786,
  'skills/compose/pages.md': 5768,
  'skills/compose/showpiece.md': 6700,
  'skills/compose/theme-proposal.md': 1294,
  'skills/craft/SKILL.md': 18514,
  'skills/craft/icon.md': 2506,
  'skills/craft/logo.md': 7564,
  'skills/edit/SKILL.md': 7000,
  'skills/handoff/SKILL.md': 2397,
  'skills/handoff/claude-ai.md': 4653,
  'skills/handoff/code.md': 9110,
  'skills/handoff/figma.md': 3366,
  'skills/kit/SKILL.md': 6284,
  'skills/learn/SKILL.md': 14067,
  'skills/learn/compiled.md': 4941,
  'skills/learn/written.md': 5720,
  'skills/rework/keep.md': 3916,
  'skills/rework/scope.md': 5407,
  'skills/rework/SKILL.md': 19928,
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
