import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Finding } from '../../../src/checks/domain/findings/finding.ts';
import type { Seen } from '../../../src/checks/domain/fixes/same.ts';
import { findingSeen, gone, issueSeen } from '../../../src/checks/domain/fixes/same.ts';
import type { VerifyIssue } from '../../../src/checks/domain/kit/kit-verify.ts';

function finding(over: Partial<Finding>): Finding {
  return {
    check: 'ds',
    rule: 'ds/raw-color',
    severity: 'fix',
    file: 'src/scss/hero.scss',
    line: 1,
    column: 1,
    element: null,
    message: 'm',
    hint: 'h',
    states: [],
    widths: [],
    ...over,
  };
}

function issue(over: Partial<VerifyIssue>): VerifyIssue {
  return {
    step: 'original',
    path: 'components.0.examples.0',
    key: 'kitIssue.originalDiffers',
    params: {},
    ...over,
  };
}

function seen(id: string): Seen {
  return { id, rule: 'r', component: null, detail: null, file: null };
}

const noTags: ReadonlyMap<string, string> = new Map();

test('a finding is the same problem when only its line moved', () => {
  const a = findingSeen(finding({ line: 4 }), noTags);
  const b = findingSeen(finding({ line: 9 }), noTags);
  assert.equal(a.id, b.id);
});

test('a finding with an element is known by its rule and element', () => {
  const base = finding({ element: 'el-1', file: 'a.tsx' });
  const otherFile = finding({ element: 'el-1', file: 'b.tsx' });
  const otherElement = finding({ element: 'el-2', file: 'a.tsx' });
  assert.equal(findingSeen(base, noTags).id, findingSeen(otherFile, noTags).id);
  assert.notEqual(findingSeen(base, noTags).id, findingSeen(otherElement, noTags).id);
});

test('a finding names the kit component its element stands for', () => {
  const tags = new Map([
    ['el-1', 'Button'],
    ['el-2', 'div'],
  ]);
  assert.equal(findingSeen(finding({ element: 'el-1' }), tags).component, 'Button');
  assert.equal(findingSeen(finding({ element: 'el-2' }), tags).component, null);
});

test('an issue is the same problem when only its numbers changed', () => {
  const a = issueSeen(
    issue({
      params: {
        key: 'Card.1',
        element: 'div',
        property: 'padding',
        copy: 3,
        original: 4,
        where: 'a',
      },
    }),
    ['A', 'B', 'Card'],
  );
  const b = issueSeen(
    issue({
      params: {
        key: 'Card.1',
        element: 'div',
        property: 'padding',
        copy: 8,
        original: 9,
        where: 'b',
      },
    }),
    ['A', 'B', 'Card'],
  );
  assert.equal(a.id, b.id);
});

test('a token wrong in two themes is two problems', () => {
  const inTheme = (theme: string): Seen =>
    issueSeen(
      issue({
        step: 'tokens',
        path: 'tokens.color.ink',
        key: 'kitIssue.tokenMismatchTheme',
        params: { token: 'color.ink', expected: '#e6e6e6', actual: '#333333', theme },
      }),
      [],
    );
  assert.notEqual(inTheme('dark').id, inTheme('dim').id);
  assert.equal(inTheme('dark').id, inTheme('dark').id);
});

test('an issue names its component and its property', () => {
  const names = ['A', 'B', 'Card'];
  const withProperty = issueSeen(
    issue({ path: 'components.2.examples.0', params: { property: 'padding' } }),
    names,
  );
  assert.equal(withProperty.component, 'Card');
  assert.equal(withProperty.detail, 'padding');
  const without = issueSeen(issue({ path: 'components.2.examples.0', params: {} }), names);
  assert.equal(without.detail, 'original');
});

test('gone keeps what the next run no longer has', () => {
  const a = seen('a');
  const b = seen('b');
  const c = seen('c');
  assert.deepEqual(gone([a, b], [b, c]), [a]);
});
