import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Group, REPEAT_PLACES } from '../../../scripts/lessons/groups.ts';
import { lessonsReport } from '../../../scripts/lessons/report.ts';
import type { Fix } from '../../../src/checks/index.ts';

function fix(place: string, n: number, rule: string): Fix {
  return {
    at: '2026-12-01T10:00:00.000Z',
    kind: 'check',
    place,
    kit: 'kitvas-ui',
    source: 'builtin',
    rule,
    component: 'Button',
    detail: null,
    file: 'src/scss/sections/hero.scss',
    lines: [`-old-${rule}-${n}`, `+new-${rule}-${n}`],
  };
}

function group(rule: string, count: number): Group {
  const places = Array.from({ length: count }, (_, i) => `drafts/p${i}/v1`);
  return {
    key: `check|${rule}|Button|null`,
    kind: 'check',
    rule,
    component: 'Button',
    detail: null,
    places,
    fixes: places.map((place, i) => fix(place, i, rule)),
    target: 'reference/compose.md',
  };
}

test("the report names each group with its places, its rules file and at most three fixes' lines", () => {
  const groups = [group('ds/raw-color', 5), group('a11y/contrast', REPEAT_PLACES)];
  const report = lessonsReport(groups, '2026-12-01');
  const rows = report.split('\n');
  assert.equal(rows.filter((line) => line.startsWith('## ')).length, 2);
  for (const g of groups) {
    assert.ok(report.includes(g.key), g.key);
    for (const place of g.places) assert.ok(report.includes(place), place);
  }
  assert.ok(report.includes('reference/compose.md'));
  const shown = rows.filter((line) => line.includes('+new-ds/raw-color-'));
  assert.ok(shown.length >= 1 && shown.length <= 3, `shown ${shown.length}`);
  const shownOther = rows.filter((line) => line.includes('+new-a11y/contrast-'));
  assert.ok(shownOther.length >= 1 && shownOther.length <= 3);
});

test('a report with no group says so in one line', () => {
  const report = lessonsReport([], '2026-12-01');
  const rows = report.split('\n');
  assert.ok(rows.some((line) => /no group/i.test(line)));
  assert.ok(!rows.some((line) => line.startsWith('## ')));
});
