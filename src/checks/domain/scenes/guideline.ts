// The guideline entries of the rules over a showpiece's scenes (ADR 0156): each scene is played, and
// its pictures and its frames say whether the stage moves, keeps up, and calms with reduced motion.

import { A11Y_MOTION } from '../guidelines/deep.ts';
import type { Guideline } from '../guidelines/types.ts';

export const UI_SCENE_STILL = {
  id: 'ui/scene-still',
  check: 'ui',
  chapter: 'motion',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uiSceneStill',
} as const satisfies Guideline;

export const UI_SCENE_SLOW = {
  id: 'ui/scene-slow',
  check: 'ui',
  chapter: 'motion',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // Frames a second a scene has to reach while it plays.
  thresholds: { minFps: 30 },
  sources: [],
  screens: null,
  key: 'uiSceneSlow',
} as const satisfies Guideline;

export const A11Y_SCENE_MOTION = {
  id: 'a11y/scene-motion',
  check: 'a11y',
  chapter: 'motion',
  mode: 'auto',
  severity: 'review',
  basis: 'source',
  thresholds: {},
  sources: A11Y_MOTION.sources,
  screens: null,
  key: 'a11ySceneMotion',
} as const satisfies Guideline;

export const SCENE_GUIDELINES: readonly Guideline[] = [
  UI_SCENE_STILL,
  UI_SCENE_SLOW,
  A11Y_SCENE_MOTION,
];
