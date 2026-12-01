// Groups the fixes of a project's log by kind of problem and keeps the ones that repeat.
import type { Fix, FixKind } from '../../src/checks/index.ts';
import { type Zod, z } from '../../src/shared/index.ts';

export const REPEAT_PLACES = 3;

const LessonSchema = z.strictObject({
  id: z.string(),
  group: z.string(),
  level: z.enum(['compiler', 'agents', 'skill']),
  file: z.string(),
  text: z.string(),
  outcome: z.enum(['kept', 'tried']),
  date: z.string(),
  numbers: z.strictObject({
    placesBefore: z.number(),
    placesAfter: z.number(),
    otherBefore: z.number(),
    otherAfter: z.number(),
    tokensSaved: z.number(),
    tokensCost: z.number(),
    trialCost: z.number(),
  }),
});
export type Lesson = Zod.infer<typeof LessonSchema>;
export const LessonsSchema = z.strictObject({ lessons: z.array(LessonSchema) });

export type Group = {
  key: string;
  kind: FixKind;
  rule: string;
  component: string | null;
  detail: string | null;
  places: string[];
  fixes: Fix[];
  target: string;
};

const CHECK_TARGET = 'reference/compose.md';
const VERIFY_TARGETS: Record<string, string> = {
  code: 'reference/write-kit-code.md',
  figma: 'reference/write-kit.md',
  web: 'reference/write-kit.md',
  images: 'reference/write-kit.md',
  npm: 'reference/learn.md',
  repo: 'reference/learn.md',
};

const keyOf = (fix: Fix): string => `${fix.kind}|${fix.rule}|${fix.component}|${fix.detail}`;

function targetOf(fixes: readonly Fix[]): string {
  const first = fixes[0];
  if (first === undefined || first.kind === 'check') return CHECK_TARGET;
  const counts = new Map<string, number>();
  for (const fix of fixes) counts.set(fix.source, (counts.get(fix.source) ?? 0) + 1);
  let best = first.source;
  for (const [source, count] of counts) {
    if (count > (counts.get(best) ?? 0)) best = source;
  }
  return VERIFY_TARGETS[best] ?? 'reference/learn.md';
}

function answered(group: Group, lessons: readonly Lesson[]): boolean {
  return lessons
    .filter((lesson) => lesson.group === group.key)
    .some(
      (lesson) =>
        lesson.outcome === 'kept' ||
        !group.fixes.some((fix) => new Date(fix.at) > new Date(lesson.date)),
    );
}

export function repeatedGroups(fixes: readonly Fix[], lessons: readonly Lesson[]): Group[] {
  const byKey = new Map<string, Fix[]>();
  for (const fix of fixes) {
    const list = byKey.get(keyOf(fix)) ?? [];
    list.push(fix);
    byKey.set(keyOf(fix), list);
  }
  const groups: Group[] = [];
  for (const [key, list] of byKey) {
    const places = [...new Set(list.map((fix) => fix.place))].sort();
    const first = list[0];
    if (first === undefined || places.length < REPEAT_PLACES) continue;
    const group: Group = {
      key,
      kind: first.kind,
      rule: first.rule,
      component: first.component,
      detail: first.detail,
      places,
      fixes: list,
      target: targetOf(list),
    };
    if (!answered(group, lessons)) groups.push(group);
  }
  return groups.sort((a, b) => b.places.length - a.places.length);
}
