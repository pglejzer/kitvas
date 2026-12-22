// `inDrawn`: a component held by another inside the whole variant that other drew as. Names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inDrawn } from '../../../../../src/compile/domain/front/react/trial/holder.ts';
import { ex } from '../../../fixtures/react-trial.ts';

const PIN = ex('<Pin />', ['Pin']);

/** The codes of `Pin` held by `name`, which drew as `code`. */
const held = (name: string, code: string, opening: string | null = `<${name}>`): string[] =>
  inDrawn({ name, opening }, { example: ex(code, ['Rack', 'Slot']), chain: [] }, PIN).map(
    (one) => one.example.code,
  );

test('inDrawn: a holder with no opening holds nothing', () => {
  assert.deepEqual(held('Slot', '<Slot side="a" />', null), []);
  assert.deepEqual(held('Slot', '<Slot>Slot</Slot>', null), []);
});

test('inDrawn: the words of the holder give way, what stands around it stays, its imports and its chain come first', () => {
  const drew = {
    example: ex('<Rack open><Slot side="a">Slot</Slot></Rack>', ['Rack', 'Slot']),
    chain: ['Rack'],
  };
  assert.deepEqual(inDrawn({ name: 'Slot', opening: '<Slot>' }, drew, PIN), [
    {
      example: ex('<Rack open><Slot side="a"><Pin /></Slot></Rack>', ['Rack', 'Slot', 'Pin']),
      chain: ['Rack', 'Slot'],
    },
  ]);
});

test('inDrawn: elements of the holder stay before it, and a holder that closes itself opens', () => {
  assert.deepEqual(held('Rack', '<Rack>Rack<Slot>Slot</Slot></Rack>'), [
    '<Rack>Rack<Slot>Slot</Slot><Pin /></Rack>',
  ]);
  assert.deepEqual(held('Slot', '<Rack><Slot side="a" /></Rack>'), [
    '<Rack><Slot side="a"><Pin /></Slot></Rack>',
  ]);
});

test('inDrawn: a render function of the holder is left out, one of what stands around it stays', () => {
  assert.deepEqual(
    held(
      'Slot',
      '<Rack render={() => <b />}><Slot render={() => <i />} side="a">Slot</Slot></Rack>',
    ),
    ['<Rack render={() => <b />}><Slot side="a"><Pin /></Slot></Rack>'],
  );
});

test('inDrawn: a holder with one plain host element takes it beside that element, then in it', () => {
  assert.deepEqual(held('Slot', '<Slot><span /></Slot>'), [
    '<Slot><span /><Pin /></Slot>',
    '<Slot><span><Pin /></span></Slot>',
  ]);
  assert.deepEqual(held('Slot', '<Slot><button type="button">Slot</button></Slot>'), [
    '<Slot><button type="button">Slot</button><Pin /></Slot>',
    '<Slot><button type="button"><Pin /></button></Slot>',
  ]);
});

test('inDrawn: a holder whose child is a function takes it in what the function returns', () => {
  assert.deepEqual(held('Slot', '<Slot>{() => <span>Slot</span>}</Slot>'), [
    '<Slot>{() => <><Pin /></>}</Slot>',
  ]);
  assert.deepEqual(held('Slot', '<Slot>{() => <><Rack>Rack</Rack></>}</Slot>'), [
    '<Slot>{() => <><Rack>Rack</Rack><Pin /></>}</Slot>',
  ]);
});
