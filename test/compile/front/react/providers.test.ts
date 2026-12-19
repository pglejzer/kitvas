import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReact } from '../../../../src/compile/domain/front/react/describe.ts';
import type { ExportFacts, PropFacts } from '../../../../src/compile/ports/types.ts';
import { exported, NPM_SOURCE, prop, readOf, typeFacts } from '../../fixtures/react-facts.ts';

const NODE = typeFacts({ node: true, element: true, kinds: ['boolean', 'number', 'string'] });
const children = prop('children', { fromReact: true, declaredBy: ['DOMAttributes'], type: NODE });
const PALETTE = typeFacts({ kinds: ['object'], named: 'type:PaintPalette' });
const palette = prop('palette', { optional: false, type: PALETTE });

function widget(name: string, props: PropFacts[] = [], partial: Partial<ExportFacts> = {}) {
  return exported(name, { doc: `The ${name}.`, signatures: [props], ...partial });
}

/** A value export that is no component, of the declared type `valueType`. */
const value = (name: string, valueType: string, partial: Partial<ExportFacts> = {}) =>
  exported(name, { component: false, callable: false, valueType, ...partial });

const providersOf = (exports: ExportFacts[]) =>
  describeReact(readOf(exports), NPM_SOURCE).providers;

test('a provider whose required prop a value export of its type fills is a candidate with a binding', () => {
  assert.deepEqual(
    providersOf([
      widget('PaintProvider', [palette, children]),
      value('basePalette', 'type:PaintPalette'),
    ]),
    [
      {
        import: { from: 'fixture-ui', name: 'PaintProvider' },
        props: {},
        bindings: { palette: { from: 'fixture-ui', name: 'basePalette' } },
      },
    ],
  );
});

test('a provider whose required prop nothing fills is no candidate', () => {
  const unit = prop('unit', {
    optional: false,
    type: typeFacts({ kinds: ['object'], named: 'type:Unit' }),
  });
  const data = prop('data', { optional: false, type: typeFacts({ kinds: ['object'] }) });
  const providers = providersOf([
    widget('RulerProvider', [unit, children]),
    widget('DataProvider', [data, children]),
    value('basePalette', 'type:PaintPalette'),
  ]);
  assert.equal(
    providers.some((p) => p.import.name === 'RulerProvider'),
    false,
  );
  assert.deepEqual(providers, []);
});

test('an enum takes its default or first value, a string its name in words; optional props stay out', () => {
  const mode = prop('mode', {
    optional: false,
    type: typeFacts({ literals: ['light', 'dark'] }),
    tags: [{ name: 'default', text: "'dark'" }],
  });
  const density = prop('density', {
    optional: false,
    type: typeFacts({ literals: ['tight', 'airy'] }),
  });
  const TEXT = typeFacts({ kinds: ['string'] });
  const brandName = prop('brandName', { optional: false, type: TEXT });
  const hint = prop('hint', { type: TEXT });
  const tone = widget('ToneProvider', [mode, density, brandName, hint, children]);
  assert.deepEqual(providersOf([tone]), [
    {
      import: { from: 'fixture-ui', name: 'ToneProvider' },
      props: { mode: 'dark', density: 'tight', brandName: 'brand name' },
      bindings: {},
    },
  ]);
});

test('a binding takes the first value export of the same module, never a hook', () => {
  const providers = providersOf([
    widget('PaintProvider', [palette, children], { module: 'fixture-ui/paint' }),
    value('otherPalette', 'type:PaintPalette'),
    value('usePalette', 'type:PaintPalette', { callable: true, module: 'fixture-ui/paint' }),
    value('darkPalette', 'type:PaintPalette', { module: 'fixture-ui/paint' }),
    value('lightPalette', 'type:PaintPalette', { module: 'fixture-ui/paint' }),
  ]);
  assert.deepEqual(providers, [
    {
      import: { from: 'fixture-ui/paint', name: 'PaintProvider' },
      props: {},
      bindings: { palette: { from: 'fixture-ui/paint', name: 'darkPalette' } },
    },
  ]);
});

test("only a component named for a provider, never React's context shape; candidates keep kit order", () => {
  const reactValue = prop('value', {
    optional: false,
    fromReact: true,
    declaredBy: ['ProviderProps'],
    type: typeFacts({ kinds: ['string'] }),
  });
  const providers = providersOf([
    widget('LayerProvider', [children]),
    widget('Palette', [palette, children]),
    widget('ScopeProvider', [reactValue, children]),
    exported('ThemeProvider', { context: true }),
    widget('PaintProvider', [palette, children]),
    value('basePalette', 'type:PaintPalette'),
  ]);
  assert.deepEqual(
    providers.map((p) => p.import.name),
    ['LayerProvider', 'PaintProvider'],
  );
  assert.deepEqual(providers[0], {
    import: { from: 'fixture-ui', name: 'LayerProvider' },
    props: {},
    bindings: {},
  });
});

test('a required children prop takes no value: the page is the children', () => {
  const required = prop('children', { optional: false, type: NODE });
  assert.deepEqual(
    providersOf([widget('FrameProvider', [required])]).map((p) => p.props),
    [{}],
  );
});
