import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Lesson, REPEAT_PLACES, repeatedGroups } from '../../../scripts/lessons/groups.ts';
import type { Fix } from '../../../src/checks/index.ts';

function fix(over: Partial<Fix> = {}): Fix {
  return {
    at: '2026-12-01T10:00:00.000Z',
    kind: 'check',
    place: 'drafts/home/v1',
    kit: 'kitvas-ui',
    source: 'builtin',
    rule: 'ds/raw-color',
    component: 'Button',
    detail: null,
    file: 'src/scss/sections/hero.scss',
    lines: ['-  color: #f00;', '+  color: var(--kit-color-danger);'],
    ...over,
  };
}

function lesson(over: Partial<Lesson> = {}): Lesson {
  return {
    id: 'L1',
    group: 'check|ds/raw-color|Button|null',
    level: 'agents',
    file: 'reference/compose.md',
    text: 'Use tokens for colour.',
    outcome: 'kept',
    date: '2026-12-02',
    numbers: {
      placesBefore: 3,
      placesAfter: 0,
      otherBefore: 0,
      otherAfter: 0,
      tokensSaved: 0,
      tokensCost: 0,
      trialCost: 0,
    },
    ...over,
  };
}

function inPlaces(places: string[], over: Partial<Fix> = {}): Fix[] {
  return places.map((place) => fix({ place, ...over }));
}

test('fixes of one kind in three places are a group', () => {
  assert.equal(REPEAT_PLACES, 3);
  const fixes = inPlaces(['drafts/c/v1', 'drafts/a/v1', 'drafts/b/v2'], { detail: 'x' });
  const groups = repeatedGroups(fixes, []);
  assert.equal(groups.length, 1);
  const [group] = groups;
  assert.equal(group?.key, 'check|ds/raw-color|Button|x');
  assert.equal(group?.kind, 'check');
  assert.equal(group?.rule, 'ds/raw-color');
  assert.equal(group?.component, 'Button');
  assert.equal(group?.detail, 'x');
  assert.deepEqual(group?.places, ['drafts/a/v1', 'drafts/b/v2', 'drafts/c/v1']);
  assert.equal(group?.fixes.length, 3);
});

test('two places are not enough', () => {
  const fixes = inPlaces(['drafts/a/v1', 'drafts/b/v1']);
  assert.deepEqual(repeatedGroups(fixes, []), []);
});

test('three fixes in one place are not enough', () => {
  const fixes = inPlaces(['drafts/a/v1', 'drafts/a/v1', 'drafts/a/v1']);
  assert.deepEqual(repeatedGroups(fixes, []), []);
});

test('a group a kept lesson answers is left out', () => {
  const fixes = inPlaces(['drafts/a/v1', 'drafts/b/v1', 'drafts/c/v1']);
  const kept = lesson({ group: 'check|ds/raw-color|Button|null', outcome: 'kept' });
  assert.deepEqual(repeatedGroups(fixes, [kept]), []);
});

test('a group tried with no gain comes back only with a newer fix', () => {
  const tried = lesson({
    group: 'check|ds/raw-color|Button|null',
    outcome: 'tried',
    date: '2026-12-02',
  });
  const older = inPlaces(['drafts/a/v1', 'drafts/b/v1', 'drafts/c/v1'], {
    at: '2026-12-01T10:00:00.000Z',
  });
  assert.deepEqual(repeatedGroups(older, [tried]), []);
  const withNewer = [...older, fix({ place: 'drafts/d/v1', at: '2026-12-03T10:00:00.000Z' })];
  const groups = repeatedGroups(withNewer, [tried]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.key, 'check|ds/raw-color|Button|null');
});

test("a check group's rules file is the makers'", () => {
  const fixes = inPlaces(['drafts/a/v1', 'drafts/b/v1', 'drafts/c/v1']);
  assert.equal(repeatedGroups(fixes, [])[0]?.target, 'reference/compose.md');
});

test("a verify group's rules file follows the kit's source", () => {
  const expected: Record<string, string> = {
    code: 'reference/write-kit-code.md',
    figma: 'reference/write-kit.md',
    web: 'reference/write-kit.md',
    images: 'reference/write-kit.md',
    npm: 'reference/learn.md',
    repo: 'reference/learn.md',
  };
  for (const [source, target] of Object.entries(expected)) {
    const fixes = inPlaces(['kits/a', 'kits/b', 'kits/c'], {
      kind: 'verify',
      rule: 'kitIssue.originalDiffers',
      component: 'Card',
      detail: 'padding',
      source,
    });
    assert.equal(repeatedGroups(fixes, [])[0]?.target, target, source);
  }
  const mixed = [
    fix({ kind: 'verify', place: 'kits/a', source: 'code', detail: 'padding' }),
    fix({ kind: 'verify', place: 'kits/b', source: 'npm', detail: 'padding' }),
    fix({ kind: 'verify', place: 'kits/c', source: 'npm', detail: 'padding' }),
  ];
  assert.equal(repeatedGroups(mixed, [])[0]?.target, 'reference/learn.md');
});
