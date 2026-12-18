// The rules over a showpiece's played scenes (ADR 0156). Pure: the app hands in what each scene did.
// Every finding is a `review`, filed on the section's TSX with the scene's label in the message.
// A scene that stands still is only still: its frame rate says nothing.

import type { RawFinding } from '../findings/finding.ts';
import { A11Y_SCENE_MOTION, UI_SCENE_SLOW, UI_SCENE_STILL } from './guideline.ts';

/** The ids of the rules in this file; each has an `auto` entry in the guideline book. */
export const SCENE_RULE_IDS: readonly string[] = [
  UI_SCENE_STILL.id,
  UI_SCENE_SLOW.id,
  A11Y_SCENE_MOTION.id,
];

/** One scene played at one width. */
export type PlayedScene = {
  label: string;
  width: number;
  moved: boolean;
  calmMoved: boolean;
  fps: number;
};

const finding = (
  rule: typeof UI_SCENE_STILL | typeof UI_SCENE_SLOW | typeof A11Y_SCENE_MOTION,
  file: string,
  scene: PlayedScene,
  params: Record<string, string | number>,
): RawFinding => ({
  check: rule.check,
  rule: rule.id,
  severity: rule.severity,
  file,
  line: 0,
  column: 0,
  element: null,
  message: { key: `checkRule.${rule.key}`, params: { scene: scene.label, ...params } },
  hint: { key: `checkHint.${rule.key}`, params: {} },
  states: [],
  widths: [scene.width],
});

/** The findings of the scenes of the section whose TSX is `file`. */
export function sceneFindings(file: string, played: readonly PlayedScene[]): RawFinding[] {
  return played.flatMap((scene): RawFinding[] => [
    ...(scene.moved ? [] : [finding(UI_SCENE_STILL, file, scene, {})]),
    ...(scene.moved && scene.fps < UI_SCENE_SLOW.thresholds.minFps
      ? [finding(UI_SCENE_SLOW, file, scene, { fps: scene.fps })]
      : []),
    ...(scene.calmMoved ? [finding(A11Y_SCENE_MOTION, file, scene, {})] : []),
  ]);
}
