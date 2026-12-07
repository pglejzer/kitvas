// The default the package's own render gives a prop its source starts with no literal: an object
// every example that leaves the prop held alike is the copy's default, read back as that object; a
// list, or objects the examples held differently, give none. The component and its prop are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { literal } from '../../../../src/compile/domain/back/at-rest.ts';
import { type Measuring, measuredProps } from '../../../../src/compile/domain/back/measured.ts';
import { input, PANEL } from '../../fixtures/ir.ts';

/** A panel whose look prop the source starts with an object over more than one line. */
const LOOKED = { ...PANEL, props: [input('look', 'unknown')] };

/** An example at rest whose instance held `look`. */
const drew = (look: unknown): Measuring => ({
  set: {},
  tag: null,
  drawn: { html: '', values: { look } },
});

const initialOf = (examples: Measuring[]): string | null =>
  measuredProps(LOOKED, examples).props[0]?.initial ?? null;

test('an object every example that leaves the prop held alike is its default, read back as that object', () => {
  // Failed while only a text, a number, a switch or null was measured: the copy's prop held nothing,
  // and the variant the view hands on from it to a part it draws was lost.
  const initial = initialOf([
    drew({ tone: 'muted', round: true }),
    drew({ round: true, tone: 'muted' }),
  ]);
  assert.match(initial ?? '', /measured in the package's own render/i);
  assert.deepEqual(literal(initial), { tone: 'muted', round: true });
});

test('objects the examples held differently, or a list, give the prop no default', () => {
  assert.equal(initialOf([drew({ tone: 'muted' }), drew({ tone: 'loud' })]), null);
  assert.equal(initialOf([drew(['one']), drew(['one'])]), null);
});
