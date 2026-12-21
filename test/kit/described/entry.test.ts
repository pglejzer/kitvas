import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../src/compile/index.ts';
import { categoryOf } from '../../../src/kit/domain/compiled-entry.ts';
import { ComponentSchema } from '../../../src/kit/domain/contract.ts';
import { describedEntry } from '../../../src/kit/domain/described/entry.ts';

const described = (name: string, extra: Partial<DescribedComponent> = {}): DescribedComponent => ({
  name,
  import: { from: 'fixture-ui', name },
  description: `${name} of the test package.`,
  deprecated: false,
  host: { tags: [], role: null },
  controls: [],
  props: [],
  pairs: [],
  parts: [],
  styling: [],
  example: null,
  opening: null,
  alone: null,
  bare: null,
  full: null,
  fullOpening: null,
  last: [],
  open: [],
  ...extra,
});

test('a plain component maps to an entry that passes the schema', () => {
  const entry = describedEntry(
    described('Badge', {
      props: [
        { name: 'tone', type: 'enum', values: ['solid', 'plain'], default: 'solid' },
        { name: 'label', type: 'string', required: true },
      ],
      styling: ['className', 'style'],
    }),
  );
  assert.equal(entry.name, 'Badge');
  assert.equal(entry.category, 'display');
  assert.deepEqual(entry.import, { from: 'fixture-ui', name: 'Badge' });
  assert.deepEqual(entry.styling, ['className', 'style']);
  // A prop holds only the fields the description set.
  assert.deepEqual(entry.props, [
    { name: 'tone', type: 'enum', values: ['solid', 'plain'], default: 'solid' },
    { name: 'label', type: 'string', required: true },
  ]);
  assert.deepEqual(entry.state, []);
  assert.deepEqual(entry.examples, []);
  assert.deepEqual(entry.a11y, []);
  assert.deepEqual(entry.parts, []);
  assert.equal('polymorphic' in entry, false);
  ComponentSchema.parse(entry);
});

test('a member part keeps its member import and a parent lists its parts', () => {
  const part = describedEntry(
    described('CardFooter', { import: { from: 'fixture-ui', name: 'Card', member: 'Footer' } }),
  );
  assert.deepEqual(part.import, { from: 'fixture-ui', name: 'Card', member: 'Footer' });
  ComponentSchema.parse(part);

  const parent = describedEntry(described('Card', { parts: ['CardSection', 'CardFooter'] }));
  assert.deepEqual(parent.parts, ['CardSection', 'CardFooter']);
  ComponentSchema.parse(parent);
});

test('a polymorphic component carries its prop and child', () => {
  const entry = describedEntry(
    described('Box', {
      polymorphic: { prop: 'as', child: 'asChild' },
      props: [{ name: 'as', type: 'element' }],
    }),
  );
  assert.deepEqual(entry.polymorphic, { prop: 'as', child: 'asChild' });
  ComponentSchema.parse(entry);
});

test('state pairs map to state, with and without a default prop', () => {
  const entry = describedEntry(
    described('Toggle', {
      pairs: [
        { value: 'open', default: 'defaultOpen', onChange: 'onOpenChange' },
        { value: 'size', onChange: 'onSizeChange' },
      ],
      props: [
        { name: 'open', type: 'boolean' },
        { name: 'defaultOpen', type: 'boolean' },
        { name: 'onOpenChange', type: 'callback' },
        { name: 'size', type: 'string' },
        { name: 'onSizeChange', type: 'callback' },
      ],
    }),
  );
  assert.deepEqual(entry.state, [
    { value: 'open', default: 'defaultOpen', onChange: 'onOpenChange' },
    { value: 'size', onChange: 'onSizeChange' },
  ]);
  ComponentSchema.parse(entry);
});

test('an example becomes the one example; none gives an empty list', () => {
  const example = { title: 'Default', code: '<Badge>New</Badge>', imports: ['Badge'] };
  assert.deepEqual(describedEntry(described('Badge', { example })).examples, [example]);
  assert.deepEqual(describedEntry(described('Badge', { example: null })).examples, []);
});

test('the category follows the host tag, then the control', () => {
  const host = (tags: string[]) => ({ host: { tags, role: null }, controls: [] });
  assert.equal(categoryOf({ ...host(['button']) }), 'action');
  assert.equal(categoryOf({ host: { tags: [], role: null }, controls: ['input'] }), 'input');
  assert.equal(categoryOf({ ...host(['div']) }), 'display');
  assert.equal(describedEntry(described('Go', host(['button']))).category, 'action');
  assert.equal(describedEntry(described('Field', { controls: ['input'] })).category, 'input');
});
