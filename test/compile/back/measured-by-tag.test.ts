// A prop the examples leave whose value at rest the package's class sets from the tag its element
// is drawn with. The run reads the prop on the instance of each example that leaves it: the
// examples of one tag held one value, those of another tag another. The copy starts the prop at the
// value its tag's examples held, marked as measured, and the compiler's own drawing reads it the
// same way. A tag no example measured leaves the prop as the source starts it. The package, the
// components and the classes are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Compiled } from '../../../src/compile/domain/back/describe.ts';
import type { Drawn } from '../../../src/compile/domain/back/measured.ts';
import { SCOPE_MARK } from '../../../src/compile/domain/back/original.ts';
import type { IrExpr } from '../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../src/compile/index.ts';
import {
  attribute,
  classOn,
  component,
  componentOf,
  element,
  input,
  irOf,
  literal,
  noValues,
  prop,
} from '../fixtures/ir.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../helpers/parity.ts';

after(stopDrawing);

/** What the comment beside a measured default says. */
const MEASURED = /measured in the package's own render/i;

/** The text of the view of `name`. */
const viewText = (compiled: Compiled, name: string): string =>
  compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';

/** The line of a view that takes its props, each with its default. */
const propsLine = (view: string): string =>
  view.split('\n').find((one) => one.startsWith('  const { ')) ?? '';

/** The package's drawing as the kit keeps it: the original file's text, and what the instance held. */
const drawn = (html: string, values: Record<string, unknown> = {}): Drawn => ({
  html: `${html}\n`,
  values,
});

/** `mode === 'turning'`: the one value of the prop the look compares with. */
const TURNING: IrExpr = {
  kind: 'binary',
  op: '===',
  left: prop('mode'),
  right: literal('turning'),
};

/**
 * A ring its element draws as a block or in a line. Its source starts `mode` at no value; its class
 * sets it when it starts, from its element's tag. Turning, its host takes a class; otherwise its arc
 * is drawn whole.
 */
const RING_SHAPE: Parameters<typeof component>[1] = {
  host: {
    tags: ['div', 'span'],
    classes: ['wd-ring'],
    bound: [classOn('wd-ring-turning', TURNING), attribute('mode', prop('mode'))],
  },
  props: [input('mode', 'string')],
  template: [
    element('span', 'wd-ring-arc', [], {
      bound: [
        attribute('data-arc', {
          kind: 'conditional',
          test: TURNING,
          yes: literal(null),
          no: literal('full'),
        }),
      ],
    }),
  ],
  styles: ['.wd-ring-turning { rotate: 45deg; }\n.wd-ring-arc { display: block; }'],
};
const RING = component('Ring', RING_SHAPE);

const MARK = `${SCOPE_MARK}="Ring"`;

/**
 * What the package drew of each example of Ring: at rest on its first tag, which its class starts
 * still; on its second tag, which its class starts turning; and the example that sets the prop,
 * which gives no value of it.
 */
const RING_DRAWN: Drawn[] = [
  drawn(
    `<div ${MARK} class="wd-ring" mode="still"><span class="wd-ring-arc" data-arc="full"></span></div>`,
    { mode: 'still' },
  ),
  drawn(
    `<span ${MARK} class="wd-ring wd-ring-turning" mode="turning"><span class="wd-ring-arc"></span></span>`,
    { mode: 'turning' },
  ),
  drawn(
    `<div ${MARK} class="wd-ring wd-ring-turning" mode="turning"><span class="wd-ring-arc"></span></div>`,
  ),
];

const drewRing = (name: string, index: number): Drawn | undefined =>
  name === 'Ring' ? RING_DRAWN[index] : undefined;

test("a prop the package starts by its element's tag starts, in the copy, at the value that tag's examples held", async () => {
  const plain = describeIr(irOf([RING]), noValues);
  const compiled = describeIr(irOf([RING]), noValues, drewRing);
  const { examples } = componentOf(compiled, 'Ring');
  assert.deepEqual(
    examples.map((one) => one.title),
    ['At rest', 'tag: span', 'mode: turning'],
  );
  // Every copy is the package's drawing: the first tag starts still, the second turning.
  for (const [index, example] of examples.entries()) {
    const copy = await drawCopy(compiled, 'Ring', example);
    const html = RING_DRAWN[index]?.html ?? '';
    assert.ok(sameMarkup(copy, html), `${example.title}\ncopy:    ${copy}\npackage: ${html}`);
  }
  // The default stands in the copy's code, with the note before it.
  const line = propsLine(viewText(compiled, 'Ring'));
  assert.match(line, /\bmode = /, line);
  assert.match(line, MEASURED, line);
  // The compiler's own drawing reads the default as the view does: by the tag it draws.
  const [atRest, second] = examples;
  assert.match(atRest?.original ?? '', /<div [^>]*\bmode="still"/, atRest?.original ?? '');
  assert.match(second?.original ?? '', /<span [^>]*\bwd-ring-turning\b/, second?.original ?? '');
  // The examples stay as the source makes them: a run's record still matches each one.
  const made = (list: typeof examples) =>
    list.map(({ title, code, mount }) => ({ title, code, mount }));
  assert.deepEqual(made(examples), made(componentOf(plain, 'Ring').examples));
});

test('a prop whose tags are not all measured keeps the source default', () => {
  // Four tags: the cap of three examples leaves the last one without an example.
  const many = component('Ring', {
    ...RING_SHAPE,
    host: { ...RING_SHAPE.host, tags: ['div', 'span', 'b', 'i'] },
  });
  const plain = describeIr(irOf([many]), noValues);
  const own = componentOf(plain, 'Ring').examples;
  assert.deepEqual(
    own.map((one) => one.title),
    ['At rest', 'tag: span', 'tag: b'],
  );
  // The package drew what the compiler draws: no class or attribute is a fact either.
  const read: Record<string, unknown>[] = [
    { mode: 'still' },
    { mode: 'turning' },
    { mode: 'turning' },
  ];
  const drew = (name: string, index: number): Drawn | undefined =>
    name === 'Ring' ? drawn(own[index]?.original ?? '', read[index]) : undefined;
  const measured = describeIr(irOf([many]), noValues, drew);
  assert.doesNotMatch(propsLine(viewText(measured, 'Ring')), MEASURED);
  assert.deepEqual(measured.files, plain.files);
});
