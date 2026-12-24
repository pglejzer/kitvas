// Plan 55, A1 and A2: a parent whose children is deprecated keeps its opening, and a required prop
// of kind component gets a tag when its type takes one, else a component that draws an element.
// Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const TEXT = typeFacts({ kinds: ['string'] });
const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const EITHER = typeFacts({
  takesElement: true,
  kinds: ['boolean', 'number', 'string', 'object', 'callable'],
});
const deprecated = [{ name: 'deprecated', text: 'Use the other one.' }];

function widget(name: string, props: PropFacts[] = [], partial: Partial<ExportFacts> = {}) {
  return exported(name, { doc: `The ${name}.`, signatures: [props], ...partial });
}

function byName(exports: ExportFacts[], name: string) {
  const component = describeReact(readOf(exports), NPM_SOURCE).components.find(
    (c) => c.name === name,
  );
  assert.ok(component, `component ${name}`);
  return component;
}

// A1

test('A1: a parent whose children is a deprecated node keeps its opening and its example without parts', () => {
  const kit = describeReact(
    readOf([
      widget('Rack', [prop('children', { type: NODE, tags: deprecated })], {
        members: [widget('Slot', [prop('children', { type: NODE })])],
      }),
    ]),
    NPM_SOURCE,
  );
  const rack = kit.components.find((c) => c.name === 'Rack');
  assert.equal(rack?.opening, '<Rack>');
  assert.equal(rack?.example?.code, '<Rack />');
  assert.deepEqual(rack?.example?.imports, ['Rack']);
});

test('A1: deprecated children that take an element or a function keep the opening, with the required attributes', () => {
  const label = prop('label', { optional: false, type: TEXT });
  const strip = byName(
    [widget('Strip', [label, prop('children', { type: EITHER, tags: deprecated })])],
    'Strip',
  );
  assert.equal(strip.opening, '<Strip label="label">');
});

// A2

test('A2: a required prop of kind component that takes a tag is written "svg", beside children words', () => {
  const as = prop('as', {
    optional: false,
    type: typeFacts({ elementType: true, takesTag: true, generic: true, kinds: ['callable'] }),
  });
  const children = prop('children', { optional: false, type: NODE });
  const frame = byName([widget('Frame', [as, children])], 'Frame');
  assert.equal(frame.example?.code, '<Frame as="svg">Frame</Frame>');

  const icon = prop('icon', {
    optional: false,
    type: typeFacts({ elementType: true, takesTag: true }),
  });
  assert.equal(byName([widget('Badge', [icon])], 'Badge').example?.code, '<Badge icon="svg" />');
});

test('a required prop that takes a string or a Vue component is written "div", and one that takes any other object beside a string its name', () => {
  const kinds: ('callable' | 'object' | 'string')[] = ['callable', 'object', 'string'];
  const tag = prop('tag', { optional: false, type: typeFacts({ takesTag: true, kinds }) });
  const children = prop('children', { type: NODE });
  assert.equal(
    byName([widget('Frame', [tag, children])], 'Frame').example?.code,
    '<Frame tag="div">Frame</Frame>',
  );
  const target = prop('target', { optional: false, type: typeFacts({ kinds }) });
  assert.equal(byName([widget('Hop', [target])], 'Hop').example?.code, '<Hop target="target" />');
});

test('A2: a required prop of kind component that takes no tag is written as a component that draws an element and hands nothing on', () => {
  const render = prop('render', {
    optional: false,
    type: typeFacts({ elementType: true, kinds: ['callable'] }),
  });
  const label = prop('label', { optional: false, type: TEXT });
  const panel = byName([widget('Panel', [label, render])], 'Panel');
  assert.equal(panel.example?.code, '<Panel label="label" render={() => <svg />} />');

  const glyph = prop('glyph', { optional: false, type: typeFacts({ elementType: true }) });
  assert.equal(
    byName([widget('Mark', [glyph])], 'Mark').example?.code,
    '<Mark glyph={() => <svg />} />',
  );
});
