// A component the source passes on from another package: that package is read too, and its
// components that hold an element stand on the passed one as `outer`. The names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeSource } from '../../../../src/compile/app/describe-source.ts';
import { outerHelpers } from '../../../../src/compile/domain/front/react/outer.ts';
import type { ExportFacts, PropFacts, TypeRequest } from '../../../../src/compile/ports/types.ts';
import { exported, fakeSource, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const children = prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE });

const widget = (name: string, props: PropFacts[], partial: Partial<ExportFacts> = {}) =>
  exported(name, { module: 'src/ui/gauge.tsx', signatures: [props], ...partial });

const SOURCE = fakeSource('src/ui', '0.0.0', { 'gauge.tsx': '' });

/** The package `dial-pack`: two components that hold an element, one that holds none, and one named as a kit component is. */
const DIAL_PACK = ['Dial', 'Ring', 'Panel'].map((name) =>
  exported(name, { module: 'dial-pack', signatures: [[children]] }),
);
const POINTER = exported('Pointer', { module: 'dial-pack', signatures: [[]] });

/** A reader of the project's modules and of `dial-pack`, with every request it got. */
function reading(own: ExportFacts[]) {
  const asked: TypeRequest[] = [];
  const read = async (request: TypeRequest) => {
    asked.push(request);
    return readOf(request.kind === 'repo' ? own : [...DIAL_PACK, POINTER]);
  };
  return { asked, read };
}

const describe = async (own: ExportFacts[]) => {
  const { asked, read } = reading(own);
  const described = await describeSource({ source: SOURCE, kind: 'repo', read, neighbours: [] });
  assert.ok(described);
  return { asked, components: described.components };
};

test('a component passed on from a package has that package read, and its components that hold an element as `outer`', async () => {
  const { asked, components } = await describe([
    widget('GaugeTip', [], { passes: 'dial-pack' }),
    widget('GaugeMark', [], { passes: 'dial-pack' }),
    widget('Panel', [children]),
  ]);
  assert.deepEqual(asked.slice(1), [{ kind: 'npm', modules: ['dial-pack'] }]);
  const tip = components.find((c) => c.name === 'GaugeTip');
  // `Pointer` holds no element, and `Panel` is a name of the kit.
  assert.deepEqual(
    tip?.outer?.map((c) => [c.name, c.import.from, c.opening]),
    [
      ['Dial', 'dial-pack', '<Dial>'],
      ['Ring', 'dial-pack', '<Ring>'],
    ],
  );
  assert.deepEqual(components.find((c) => c.name === 'GaugeMark')?.outer, tip?.outer);
  assert.equal(components.find((c) => c.name === 'Panel')?.outer, undefined);
});

test('a source that passes no component on reads no other package, and no component has `outer`', async () => {
  const { asked, components } = await describe([
    widget('GaugeTip', []),
    widget('Panel', [children]),
  ]);
  assert.equal(asked.length, 1);
  assert.deepEqual(
    components.map((c) => c.outer),
    [undefined, undefined],
  );
});

test('the helpers of the outer components are the ones the imports name, each once', async () => {
  const { components } = await describe([
    widget('GaugeTip', [], { passes: 'dial-pack' }),
    widget('GaugeMark', [], { passes: 'dial-pack' }),
  ]);
  assert.deepEqual(outerHelpers(components, new Set(['Ring', 'GaugeTip'])), [
    {
      name: 'Ring',
      import: { from: 'dial-pack', name: 'Ring' },
      kind: 'component',
      description: 'Ring',
    },
  ]);
  assert.deepEqual(outerHelpers(components, new Set(['GaugeTip'])), []);
});
