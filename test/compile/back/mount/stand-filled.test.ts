// A part that stands in a parent that takes text: its parent's own example holds its name as text,
// which gives the parent its height, while the part's example holds nothing beside the part. So its
// mount also holds the part with the parent's name as text before it, which the run stands where the
// parent drew no area at rest (`held`). Held so by the run, its copy stands behind the same text; held
// whole without it, its copy stands behind none. A part in a parent that takes no text has no such
// stand, nor one that stands for a column. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  prop,
  slot,
  when,
} from '../../fixtures/ir.ts';

/** A component of its own tag, standing in `inside`, its template `template`. */
const shaped = (
  name: string,
  tag: string,
  inside: string | null,
  more: Partial<Pick<IrComponent, 'props' | 'slots' | 'template'>> = {},
): IrComponent => {
  const made = component(name, { selector: tag, host: { tags: [tag], classes: [tag] }, ...more });
  return { ...made, stand: { ...made.stand, inside } };
};

/** A frame that draws its content where its element stands, and a knob that stands in it. */
const FRAME = shaped('Frame', 'wd-frame', null, { slots: CHILDREN, template: [slot()] });
const KNOB = shaped('Knob', 'wd-knob', 'Frame');
/** A gallery that draws its content in a body of its own, and a backdrop that stands in it. */
const GALLERY = shaped('Gallery', 'wd-gallery', null, {
  slots: CHILDREN,
  template: [element('div', 'wd-gallery__body', [slot()])],
});
const BACKDROP = shaped('Backdrop', 'wd-backdrop', 'Gallery');
/** A track that takes no text, and a thumb that stands in it. */
const TRACK = shaped('Track', 'wd-track', null, {
  template: [element('div', 'wd-track__line')],
});
const THUMB = shaped('Thumb', 'wd-thumb', 'Track');
/** A part of `tag` in `inside` that stands for a column: the package draws no element of it. */
const column = (name: string, tag: string, inside: string): IrComponent => {
  const made = shaped(name, tag, inside);
  return { ...made, stand: { ...made.stand, asColumn: { input: 'name', cells: ['Cell'] } } };
};
const LANE = column('Lane', 'wd-lane', 'Frame');
const SHELF = column('Shelf', 'wd-shelf', 'Gallery');

const PACKAGE = [FRAME, KNOB, GALLERY, BACKDROP, TRACK, THUMB, LANE, SHELF];

/** The example of `name` at rest, with what the run drew of it (`drawn`, its first example). */
function atRest(name: string, drawn?: Drawn): CompiledExample {
  const of = (one: string, index: number): Drawn | undefined =>
    one === name && index === 0 ? drawn : undefined;
  const described = componentOf(describeIr(irOf(PACKAGE), noValues, of), name);
  const found = described.examples.find((example) => example.title === 'At rest');
  assert.ok(found, `${name} has an example at rest`);
  return found;
}

// Failed while a part out of flow stood in an empty parent only: the parent drew no area, so the
// part had none either, and nothing of it was compared.
test('a part in a parent that takes text is also mounted behind the parent name, as the parent own example holds it', () => {
  const knob = atRest('Knob').mount;
  assert.equal(knob.markup, '<wd-frame><wd-knob data-kv-scope="Knob"></wd-knob></wd-frame>');
  assert.deepEqual(knob.held, {
    markup: '<wd-frame>Frame<wd-knob data-kv-scope="Knob"></wd-knob></wd-frame>',
    imports: knob.imports,
  });
  const backdrop = atRest('Backdrop').mount;
  assert.equal(
    backdrop.held?.markup,
    '<wd-gallery>Gallery<wd-backdrop data-kv-scope="Backdrop"></wd-backdrop></wd-gallery>',
  );
});

test('a part in a parent that takes no text has no such stand', () => {
  assert.equal(atRest('Thumb').mount.held, undefined);
});

// Failed while a part that stands for a column was mounted behind its parent's name too: the package
// draws no element of it, so the run held it in place of what it drew, and its copy stood that text
// in each row.
test('a part that stands for a column has no such stand: the package draws no element of it', () => {
  assert.equal(atRest('Lane').mount.held, undefined);
  assert.equal(atRest('Shelf').mount.held, undefined);
});

// Failed while the copy stood in its parent with nothing beside it: the original held the parent's
// name the run stood it behind, and the copy did not.
test('held so by the run, its copy stands behind the same text in its parent', () => {
  const html = (text: string): string =>
    `<wd-frame>${text}<wd-knob data-kv-scope="Knob"></wd-knob></wd-frame>`;
  const knob = atRest('Knob', { html: html('Frame'), values: {}, whole: true, held: true });
  assert.equal(knob.code, '<Frame>Frame<Knob /></Frame>');
  assert.deepEqual(knob.imports, ['Knob', 'Frame']);
  const backdrop = atRest('Backdrop', {
    html: '<wd-gallery><div class="wd-gallery__body">Gallery<wd-backdrop data-kv-scope="Backdrop"></wd-backdrop></div></wd-gallery>',
    values: {},
    whole: true,
    held: true,
  });
  assert.equal(backdrop.code, '<Gallery>Gallery<Backdrop /></Gallery>');
});

/** A caption that draws nothing alone: its label is all it shows, and a bar's template draws it. */
const CAPTION = shaped('Caption', 'wd-caption', null, {
  props: [input('label', 'unknown', 'null'), input('wide', 'boolean', 'false')],
  // The wide one is an example of its own, which the run finds nowhere: only the first is given.
  template: [
    element('span', 'wd-caption__text', []),
    when(prop('wide'), [element('i', 'wd-caption__end', [])]),
  ],
});

// Failed while the values the run read on a part it found as another component drew it were left
// out of the example's code: the original showed the label, and the copy stood empty.
test('a part the run held and found as another component drew it is given in its code what that one gave it', () => {
  const caption = (drawn: Drawn): string => {
    const compiled = describeIr(irOf([CAPTION]), noValues, (_name, index) =>
      index === 0 ? drawn : undefined,
    );
    return componentOf(compiled, 'Caption').examples[0]?.code ?? '';
  };
  const drew: Drawn = {
    html: '<wd-caption data-kv-scope="Caption"><span class="wd-caption__text">Hex</span></wd-caption>',
    values: { label: 'Hex', wide: false },
  };
  assert.equal(caption({ ...drew, held: true }), '<Caption label={"Hex"} />');
  // One drawn where its own example stands holds what its class gave itself: the code gives none.
  assert.equal(caption(drew), '<Caption />');
});

test('held whole without that text, its copy stands behind none', () => {
  const html = '<wd-frame><wd-knob data-kv-scope="Knob"></wd-knob></wd-frame>';
  assert.equal(atRest('Knob', { html, values: {}, whole: true }).code, '<Frame><Knob /></Frame>');
});
