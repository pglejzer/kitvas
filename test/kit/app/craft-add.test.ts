import assert from 'node:assert/strict';
import { test } from 'node:test';
import { propsOf } from '../../../src/kit/app/craft-add.ts';

const label = { name: 'label', type: 'string', required: true };
const tone = { name: 'tone', type: 'enum', values: ['info', 'warn'] };

// Failed: the type was read by two regular expressions, one simple prop a line up to the first `}`.
test('the props of a crafted component are read however its props type is written', () => {
  const cases: [string, string, unknown[]][] = [
    [
      'one prop a line',
      "type SparkProps = {\n  label: string;\n  tone?: 'info' | 'warn';\n};",
      [label, tone],
    ],
    [
      'all on one line',
      "type SparkProps = { label: string; tone?: 'info' | 'warn' };",
      [label, tone],
    ],
    [
      'an object first',
      'interface SparkProps {\n  item: { id: string };\n  label: string;\n}',
      [{ name: 'item', type: 'object', required: true }, label],
    ],
    [
      'a function with two parameters',
      'interface SparkProps {\n  onMove: (from: number, to: number) => void;\n  label: string;\n}',
      [{ name: 'onMove', type: 'callback', required: true }, label],
    ],
    [
      'a union over several lines',
      "type SparkProps = {\n  tone?:\n    | 'info'\n    | 'warn';\n  label: string;\n};",
      [tone, label],
    ],
    [
      'comments that hold braces',
      "type SparkProps = {\n  /** Shown as {label}. */\n  label: string; // }\n  tone?: 'info' | 'warn';\n};",
      [label, tone],
    ],
  ];
  for (const [form, text, props] of cases) assert.deepEqual(propsOf(text), props, form);
});
