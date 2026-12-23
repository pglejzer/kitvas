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

test("the components named for a provider come first, then those whose children take a node; never React's context shape", () => {
  const reactValue = prop('value', {
    optional: false,
    fromReact: true,
    declaredBy: ['ProviderProps'],
    type: typeFacts({ kinds: ['string'] }),
  });
  const providers = providersOf([
    widget('LayerProvider', [children]),
    widget('Palette', [palette, children]),
    widget('Badge', [prop('label')]),
    widget('ScopeProvider', [reactValue, children]),
    exported('ThemeProvider', { context: true }),
    widget('PaintProvider', [palette, children]),
    value('basePalette', 'type:PaintPalette'),
  ]);
  assert.deepEqual(
    providers.map((p) => p.import.name),
    ['LayerProvider', 'PaintProvider', 'Palette'],
  );
  assert.deepEqual(providers[0], {
    import: { from: 'fixture-ui', name: 'LayerProvider' },
    props: {},
    bindings: {},
  });
});

test('an optional prop typed by an object type a value of the module holds gives a bound candidate after the bare one', () => {
  const skin = prop('theme', { type: typeFacts({ kinds: ['object'], named: 'type:Skin' }) });
  const look = prop('look', { type: typeFacts({ kinds: ['object'], named: 'type:Palette' }) });
  const providers = providersOf([
    widget('ShellProvider', [skin, children]),
    widget('FrameProvider', [look, children], { module: 'fixture-ui/frame' }),
    value('plainSkin', 'type:Skin'),
    value('softPalette', 'type:Palette', { module: 'fixture-ui/frame' }),
  ]);
  assert.deepEqual(providers, [
    { import: { from: 'fixture-ui', name: 'ShellProvider' }, props: {}, bindings: {} },
    {
      import: { from: 'fixture-ui', name: 'ShellProvider' },
      props: {},
      bindings: { theme: { from: 'fixture-ui', name: 'plainSkin' } },
    },
    { import: { from: 'fixture-ui/frame', name: 'FrameProvider' }, props: {}, bindings: {} },
    {
      import: { from: 'fixture-ui/frame', name: 'FrameProvider' },
      props: {},
      bindings: { look: { from: 'fixture-ui/frame', name: 'softPalette' } },
    },
  ]);
});

test('an optional prop no value of its module has the type of gives the bare candidate alone', () => {
  const skin = prop('theme', { type: typeFacts({ kinds: ['object'], named: 'type:Skin' }) });
  const plain = prop('tone', { type: typeFacts({ kinds: ['object'] }) });
  const providers = providersOf([
    widget('ShellProvider', [skin, children]),
    widget('ToneProvider', [plain, children]),
    value('otherSkin', 'type:Skin', { module: 'fixture-ui/other' }),
    value('anything', ''),
  ]);
  assert.deepEqual(
    providers.map((p) => [p.import.name, p.bindings]),
    [
      ['ShellProvider', {}],
      ['ToneProvider', {}],
    ],
  );
});

test('an optional prop with fitting values gives a bare candidate, then one bound to each fit in order', () => {
  const skin = prop('theme', {
    type: typeFacts({ kinds: ['object'], named: 'type:SkinPart' }),
    fits: ['lightSkin', 'darkSkin'],
  });
  const providers = providersOf([
    widget('ShellProvider', [skin, children]),
    value('lightSkin', 'type:Skin'),
    value('darkSkin', 'type:Skin'),
  ]);
  const shell = { from: 'fixture-ui', name: 'ShellProvider' };
  assert.deepEqual(providers, [
    { import: shell, props: {}, bindings: {} },
    {
      import: shell,
      props: {},
      bindings: { theme: { from: 'fixture-ui', name: 'lightSkin' } },
    },
    {
      import: shell,
      props: {},
      bindings: { theme: { from: 'fixture-ui', name: 'darkSkin' } },
    },
  ]);
});

test('an optional prop whose own type has several values gives one candidate for each fit, in export order', () => {
  const skin = prop('skin', {
    type: typeFacts({ kinds: ['object'], named: 'type:Skin' }),
    fits: ['darkSkin', 'defaultSkin', 'lightSkin'],
  });
  const providers = providersOf([
    widget('ShellProvider', [skin, children]),
    value('darkSkin', 'type:Skin'),
    value('defaultSkin', 'type:Skin'),
    value('lightSkin', 'type:Skin'),
  ]);
  const shell = { from: 'fixture-ui', name: 'ShellProvider' };
  assert.deepEqual(
    providers,
    [
      undefined,
      ...['darkSkin', 'defaultSkin', 'lightSkin'].map((name) => ({
        skin: { from: 'fixture-ui', name },
      })),
    ].map((bindings) => ({ import: shell, props: {}, bindings: bindings ?? {} })),
  );
});

test('a held value with no fits is bound in the bound candidate and in every fitted one', () => {
  const look = prop('look', { type: typeFacts({ kinds: ['object'], named: 'type:Look' }) });
  const skin = prop('skin', {
    type: typeFacts({ kinds: ['object'], named: 'type:SkinPart' }),
    fits: ['coolSkin', 'warmSkin'],
  });
  const providers = providersOf([
    widget('FrameProvider', [look, skin, children]),
    value('softLook', 'type:Look'),
    value('coolSkin', 'type:Skin'),
    value('warmSkin', 'type:Skin'),
  ]);
  const frame = { from: 'fixture-ui', name: 'FrameProvider' };
  const soft = { from: 'fixture-ui', name: 'softLook' };
  assert.deepEqual(
    providers.map((p) => p.bindings),
    [
      {},
      { look: soft, skin: { from: 'fixture-ui', name: 'coolSkin' } },
      { look: soft, skin: { from: 'fixture-ui', name: 'warmSkin' } },
    ],
  );
  assert.ok(providers.every((p) => p.import.name === frame.name));
});

test('a required prop is bound by its own type only, whatever fits lists', () => {
  const required = prop('palette', {
    optional: false,
    type: PALETTE,
    fits: ['otherPalette'],
  });
  const providers = providersOf([
    widget('PaintProvider', [required, children]),
    value('otherPalette', 'type:Other'),
    value('basePalette', 'type:PaintPalette'),
  ]);
  assert.deepEqual(
    providers.map((p) => p.bindings),
    [{ palette: { from: 'fixture-ui', name: 'basePalette' } }],
  );
});

test('the root of a compound and the component beside it are no page provider; their parts hold their context', () => {
  const part = [prop('label')];
  assert.deepEqual(
    providersOf([
      widget('Dial', [children]),
      widget('DialRoot', [children]),
      widget('DialKnob', part),
    ]),
    [],
  );
  assert.deepEqual(providersOf([widget('GaugeRoot', [children]), widget('GaugeNeedle', part)]), []);
});

test('a component beside a part of its name stays a candidate when it is no compound root', () => {
  assert.deepEqual(
    providersOf([
      widget('Skin', [children]),
      widget('SkinPanel', [children]),
      widget('LayerProvider', [children]),
      widget('Palette', [palette, children]),
      value('basePalette', 'type:PaintPalette'),
    ]).map((p) => p.import.name),
    ['LayerProvider', 'Skin', 'SkinPanel', 'Palette'],
  );
});

test('a required children prop takes no value: the page is the children', () => {
  const required = prop('children', { optional: false, type: NODE });
  assert.deepEqual(
    providersOf([widget('FrameProvider', [required])]).map((p) => p.props),
    [{}],
  );
});
