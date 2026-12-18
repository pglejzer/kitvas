// The checks of a showpiece's scenes (ADR 0156): each scene is played at both main widths in the
// baseline state, in the default combination of the options and then with each single other value,
// one play at a time so the frame count is fair. Three pictures of each scene are written to
// `build/shots/scenes/` and the rules over what the play showed give the findings.

import { join } from 'node:path';
import { pascalCase, type Scenes } from '../../../drafts/index.ts';
import type { DraftOption } from '../../../shared/index.ts';
import type { RawFinding, SceneShot } from '../../domain/findings/finding.ts';
import { pageErrorFinding, VIEWPORTS } from '../../domain/page/page.ts';
import { type PlayedScene, sceneFindings } from '../../domain/scenes/scene-rules.ts';
import type { Browser } from '../../ports/browser.ts';
import { type OtherValue, otherValues, tagged } from '../browser-checks.ts';

export type SceneInput = {
  /** Absolute folder of the draft version. */
  versionDir: string;
  scenes: Scenes;
  /** The state the scenes are played in. */
  baseline: string;
  options: readonly DraftOption[];
};

export type SceneResult = { findings: RawFinding[]; shots: SceneShot[] };

/** One browser session for all the plays, closed at the end whatever happens. */
export async function sceneChecks(browser: Browser, input: SceneInput): Promise<SceneResult> {
  const { versionDir, scenes, baseline } = input;
  const page = join(versionDir, 'build', 'html', 'index.html');
  const file = `src/tsx/sections/${pascalCase(scenes.section)}.tsx`;
  const absolute = (name: string): string => join(versionDir, ...name.split('/'));
  const combos: OtherValue[][] = [[], ...otherValues(input.options).map((other) => [other])];
  const findings: RawFinding[] = [];
  const shots: SceneShot[] = [];
  const session = await browser.open();
  try {
    if (session.play === undefined) return { findings, shots };
    for (const others of combos) {
      for (const { width, height } of VIEWPORTS) {
        const suffix = others.map((other) => `.${other.id}-${other.value}`).join('');
        const planned = scenes.scenes.map((scene) => {
          const stem = `build/shots/scenes/${scene.id}-${width}${suffix}`;
          const kept = {
            start: `${stem}.start.png`,
            end: `${stem}.end.png`,
            calm: `${stem}.calm.png`,
          };
          return { scene, kept };
        });
        const played = await session.play({
          page,
          state: baseline,
          width,
          height,
          options: Object.fromEntries(others.map((other) => [other.id, other.value])),
          section: scenes.section,
          scenes: planned.map(({ scene, kept }) => ({
            at: scene.at,
            wait: scene.wait,
            start: absolute(kept.start),
            end: absolute(kept.end),
            calm: absolute(kept.calm),
          })),
        });
        const labelled: PlayedScene[] = [];
        planned.forEach(({ scene, kept }, i) => {
          const result = played.scenes[i];
          if (result === undefined) return;
          labelled.push({ label: scene.label, width, ...result });
          shots.push({
            scene: scene.id,
            width,
            ...kept,
            fps: result.fps,
            ...(others.length === 0
              ? {}
              : { options: others.map((other) => ({ id: other.id, value: other.value })) }),
          });
        });
        const found = [
          ...played.pageErrors.map((text) => pageErrorFinding(text, { state: baseline, width })),
          ...sceneFindings(file, labelled),
        ];
        findings.push(...(others.length === 0 ? found : tagged(found, others)));
      }
    }
    return { findings, shots };
  } finally {
    await session.close();
  }
}
