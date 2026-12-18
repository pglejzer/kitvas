// scenes.json: the scenes of a showpiece's stage (ADR 0156), read by the render's check to scroll to
// each one and look at it, and by the section's context.

import { type Issue, OPTION_ID, z } from '../../shared/index.ts';

const SceneSchema = z.strictObject({
  id: z.string().regex(OPTION_ID),
  label: z.string().min(1),
  /** Window heights below the section's top. */
  at: z.number().min(0).max(60),
  /** Seconds the scene plays before its second picture. */
  wait: z.number().min(1).max(15),
});

export type Scene = { id: string; label: string; at: number; wait: number };
export type Scenes = { section: string; scenes: Scene[] };

const rises = (scenes: readonly Scene[]): boolean =>
  scenes.every((scene, index) => index === 0 || scene.at > (scenes[index - 1]?.at ?? 0));

const ScenesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  section: z.string().min(1),
  scenes: z
    .array(SceneSchema)
    .min(1)
    .max(12)
    .refine((scenes) => new Set(scenes.map((scene) => scene.id)).size === scenes.length)
    .refine(rises),
});

/** The scenes of a file that reads; `null` for a missing one and for one that does not. */
export function parseScenes(raw: unknown): Scenes | null {
  const parsed = ScenesSchema.safeParse(raw);
  return parsed.success ? { section: parsed.data.section, scenes: parsed.data.scenes } : null;
}

/** The problems of a scenes file; a missing file (`undefined`) has none. `sections` are the layout's ids. */
export function scenesIssues(raw: unknown, sections: readonly string[]): Issue[] {
  if (raw === undefined) return [];
  const scenes = parseScenes(raw);
  if (scenes === null) return [{ path: 'scenes', key: 'draftIssue.scenesInvalid', params: {} }];
  return sections.includes(scenes.section)
    ? []
    : [
        {
          path: 'scenes.section',
          key: 'draftIssue.scenesSection',
          params: { section: scenes.section },
        },
      ];
}
