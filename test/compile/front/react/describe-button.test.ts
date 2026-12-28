// What every button takes, kept beside the props for a component whose drawing is a button.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { PropFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const children = prop('children', { fromReact: true, type: typeFacts({ node: true }) });

test('what a button takes is told apart from the props where only the types of React give it', () => {
  const click = prop('onClick', {
    fromReact: true,
    declaredBy: ['DOMAttributes'],
    type: typeFacts({ kinds: ['callable'] }),
  });
  const own = prop('onClick', { type: typeFacts({ kinds: ['callable'] }) });
  const names = (props: PropFacts[]) => {
    const chip = exported('Chip', { signatures: [props] });
    const one = describeReact(readOf([chip]), NPM_SOURCE).components[0];
    return [one?.props.map((p) => p.name), one?.asButton?.map((p) => p.name)];
  };
  assert.deepEqual(names([children, click]), [['children'], ['onClick']]);
  assert.deepEqual(names([children, own]), [['children', 'onClick'], undefined]);
  assert.deepEqual(names([children]), [['children'], undefined]);
});
