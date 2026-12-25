// The Angular front end over a whole package: what the package offers, which declarations are
// sheets, which are not compiled and why, which are skipped, and the definitions an agent is handed.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { angularPackage } from '../../../../src/compile/domain/front/angular/front.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { stateOf } from '../../../../src/compile/domain/ir-walk.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf as compiledIn, noValues } from '../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  modulesOf,
  packageOf,
  packageWith,
  typesOf,
} from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';
import { named, parser, tinyIr } from '../../helpers/tiny-ir.ts';

after(stopDrawing);

/** Why a component was not compiled. */
function whyOf(component: IrComponent): string {
  const { why } = component;
  assert.ok(why !== null, `${component.name} says why it is not compiled`);
  return why;
}

test('exported follows the export line', () => {
  const hidden = tinyIr.components.filter((one) => !one.exported);
  assert.deepEqual(
    hidden.map((one) => one.name),
    ['_TinyHidden'],
  );
  assert.equal(named('TinyMenu').exported, true);
});

test("an open member's definition is its text, cut at 40 lines", () => {
  // `_points` has 42 lines in the class, `_summary` 4; the class indent is not part of the text.
  const chart = named('TinyChart');
  const [points, summary] = chart.definitions;
  const lines = points?.text.split('\n') ?? [];
  const whole = [
    '_summary() {',
    '  const total = this.values.reduce((sum, each) => sum + each, 0);',
    "  return this.values.length + ' values, ' + total + ' in all';",
    '}',
  ].join('\n');
  assert.deepEqual(
    chart.definitions.map((one) => one.name),
    ['_points', '_summary'],
  );
  assert.equal(lines.length, 40);
  assert.deepEqual(lines.slice(0, 2), ['_points() {', '  const values = this.values;']);
  assert.equal(lines[38], '    return text.slice(0, 2000);');
  assert.equal(summary?.text, whole);
});

test('a declaration with only styles is a sheet', () => {
  const css = [
    '.tiny-focus-ring {',
    '  outline: 2px solid currentColor;',
    '  outline-offset: 2px;',
    '}',
    '',
  ].join('\n');
  assert.deepEqual(tinyIr.sheets, [{ name: '_TinyCommonStyles', css }]);
  assert.equal(
    tinyIr.components.some((one) => one.name === '_TinyCommonStyles'),
    false,
  );
});

test("a base package's sheet the package's own code names is one of its sheets; one it does not name is not", () => {
  const sheet = (name: string, css: string): string =>
    declaration(`class ${name}`, 'Component', drawn('ng-component', '', css));
  const base = modulesOf('wd-base', {
    'wd-base.mjs': [
      sheet('_HiddenLoader', '.wd-hidden { position: absolute; }'),
      sheet('_ResetLoader', '.wd-reset { margin: 0; }'),
      'export { _HiddenLoader, _ResetLoader };',
      '',
    ].join('\n'),
  });
  const source = packageOf(
    'wd-badges',
    [
      "import { _HiddenLoader } from 'wd-base';",
      declaration(
        'class WdBadge',
        'Component',
        drawn('wd-badge', '<span class="wd-hidden">New</span>', '.wd-badge { display: flex; }'),
        ['_styles = loadStyles(_HiddenLoader);'],
      ),
    ],
    ['WdBadge'],
  );
  const ir = angularPackage.ir({ source, bases: [base] }, parser);
  assert.deepEqual(ir.sheets, [
    { name: '_HiddenLoader', css: '.wd-hidden { position: absolute; }' },
  ]);
  assert.deepEqual(
    ir.components.map((one) => one.name),
    ['WdBadge'],
  );
});

test('the sheet a package names for the whole of itself is told to its user, and a look it gives is a look', () => {
  const lines = [
    declaration(
      'class WdBell',
      'Component',
      drawn('wd-bell', '<i class="wd-bell__mark" [class.wd-bell__mark--loud]="_loud()"></i>', ''),
      ['_loud() { return this.volume > 3; }'],
    ),
  ];
  const source = packageOf('wd-bells', lines, ['WdBell']);
  const files: Record<string, string> = {
    'package.json': JSON.stringify({
      name: 'wd-bells',
      version: '1.0.0',
      exports: {
        '.': './fesm2022/wd-bells.mjs',
        './wd-bells.night.css': { style: './wd-bells.night.css' },
        './wd-bells.css': { style: './wd-bells.min.css' },
      },
    }),
    'wd-bells.min.css': '.wd-bell__mark--loud { color: red; }',
  };
  const ir = irOfPackage({ ...source, read: (path) => files[path] ?? source.read(path) });
  assert.deepEqual(ir.styles, ['wd-bells/wd-bells.css']);
  assert.equal(stateOf(componentIn(ir, 'WdBell')), 'look');
  // With no sheet that names the class, what it does is no look.
  assert.equal(stateOf(componentIn(irOfPackage(source), 'WdBell')), 'behaviour');
});

test('the provider functions that ask for nothing are the ones a run calls with nothing', () => {
  const names = ['provideWdDates', 'provideWdInk', 'provideWdPair', 'provideWdPlain'];
  const lines = names.map((name) => `function ${name}(config, other) { return [config, other]; }`);
  const types = typesOf(
    [
      'declare function provideWdDates(config?: WdDates | WdDatesOf): Provider[];',
      'declare function provideWdInk(ink: string): Provider[];',
      'declare function provideWdPair(name: string, config?: WdDates): Provider[];',
      // One that takes nothing at all is called without the types' word.
      'declare function provideWdPlain(): Provider[];',
    ],
    names,
  );
  const ir = irOfPackage(packageWith('wd-dates', 'wd-dates', lines, names, types));
  assert.deepEqual(ir.free, [{ name: 'provideWdDates', from: 'wd-dates' }]);
});

test("a minVersion above the parser's major is not compiled and the reason names both", () => {
  const future = named('TinyFuture');
  const why = whyOf(future);
  assert.equal(stateOf(future), 'not-compiled');
  assert.ok(why.includes('23.0.0'), why);
  assert.ok(why.includes(parser.VERSION.full), why);
});

test('a declaration that does not parse is not compiled and the others are', () => {
  const failed = tinyIr.components.filter((one) => stateOf(one) === 'not-compiled');
  const explained = tinyIr.components.filter((one) => one.why !== null);
  assert.deepEqual(
    failed.map((one) => one.name),
    ['TinyFuture', 'TinyBroken'],
  );
  assert.deepEqual(explained, failed);
  // The parse error's first line names the closing tag no element opened.
  assert.match(whyOf(named('TinyBroken')), /span/);
});

/** A component of `selector` drawing `template`, with `host` its host's declaration. */
const declared = (name: string, selector: string, template: string, host: string): string =>
  declaration(`class ${name}`, 'Component', [
    `selector: ${JSON.stringify(selector)}`,
    `template: ${JSON.stringify(template)}`,
    'styles: []',
    `host: ${host}`,
  ]);

const MARKS = packageOf(
  'wd-marks',
  [
    declared(
      'WdArrowMark',
      '[wdMark="arrow"]',
      '<svg:path d="M0 0L4 4" fill-rule="evenodd" />',
      '{ attributes: { "viewBox": "0 0 14 14" } }',
    ),
    declared(
      'WdCode',
      'wd-code',
      '<input inputmode="numeric" autocorrect="off" /><time datetime="2026-01-01"></time>',
      '{ attributes: { "role": "group" } }',
    ),
    declaration(
      'class WdNote',
      'Component',
      [...drawn('wd-note', '<span>{{ label }}</span>'), 'inputs: { label: "label", text: "text" }'],
      ["label = '';", 'text = false;'],
    ),
  ],
  ['WdArrowMark', 'WdCode', 'WdNote'],
);

test("a template written in the SVG namespace with no svg of its own is drawn in its host, an svg, and each attribute keeps React's name", async () => {
  const ir = irOfPackage(MARKS);
  // Failed while the host was a div: the path drawn outside SVG and `viewBox` lower-cased.
  assert.deepEqual(componentIn(ir, 'WdArrowMark').host.tags, ['svg']);
  const compiled = describeIr(ir, noValues);
  const [first] = compiledIn(compiled, 'WdArrowMark').examples;
  assert.ok(first, 'WdArrowMark has an example');
  const copy = await drawCopy(compiled, 'WdArrowMark', { ...first, code: '<WdArrowMark />' });
  assert.match(copy, /^<svg[^>]* viewBox="0 0 14 14"[^>]*><path d="M0 0L4 4" fill-rule="evenodd"/);
  const code = compiled.files.find((file) => file.path === 'components/WdCode.tsx')?.text ?? '';
  // Failed while an attribute React names in camel case was lower-cased.
  assert.match(code, /inputMode: "numeric"/);
  assert.match(code, /autoCorrect: "off"/);
  assert.match(code, /dateTime: "2026-01-01"/);
});

test('a prop named as a helper the view calls takes another name, so the view still draws', async () => {
  const compiled = describeIr(irOfPackage(MARKS), noValues);
  const [first] = compiledIn(compiled, 'WdNote').examples;
  assert.ok(first, 'WdNote has an example');
  // Failed while the prop `text` hid the helper the view draws text with: it threw.
  const copy = await drawCopy(compiled, 'WdNote', {
    ...first,
    code: '<WdNote label="Hi" textValue />',
  });
  assert.match(copy, /<span>Hi<\/span>/);
});

test('a mark on a template that nothing of the package asks for draws nothing, and is skipped', () => {
  // A directive that takes the template it stands on, as its factory asks: one a column asks for by
  // its class, and one nothing asks for.
  const mark = (type: string, selector: string): string =>
    declaration(
      `class ${type}`,
      'Directive',
      [`selector: "${selector}"`],
      ['template = inject(TemplateRef);'],
    );
  const source = packageOf(
    'wd-marks',
    [
      mark('WdCellDef', '[wdCellDef]'),
      mark('WdLooseMark', '[wdLooseMark]'),
      declaration(
        'class WdColumn',
        'Directive',
        [
          'selector: "[wdColumn]"',
          'queries: [{ propertyName: "cell", first: true, predicate: WdCellDef, descendants: true }]',
        ],
        ['cell;'],
      ),
    ],
    ['WdCellDef', 'WdColumn', 'WdLooseMark'],
  );
  const ir = irOfPackage(source);
  // Failed while it was compiled: the run stood it on a template nothing draws, and found no
  // element of it.
  assert.deepEqual(ir.skipped, [
    { name: 'WdLooseMark', why: 'a mark on a template that nothing of the package asks for' },
  ]);
  assert.deepEqual(
    ir.components.map((one) => one.name),
    ['WdCellDef', 'WdColumn'],
  );
});

test('a component declared with no selector that another one extends is a base class, and is skipped', () => {
  // The framework names each declared with none the same: one a class extends, one nothing extends.
  const source = packageOf(
    'wd-shapes',
    [
      declaration('class WdShape', 'Component', drawn('ng-component', '')),
      declaration('class WdRing extends WdShape', 'Component', drawn('wd-ring', '<i></i>')),
      declaration('class WdNote', 'Component', drawn('ng-component', '<p>Saved</p>')),
    ],
    ['WdNote', 'WdRing', 'WdShape'],
  );
  const ir = irOfPackage(source);
  // Failed while it was compiled: its example stood as an element no page writes, and threw.
  assert.deepEqual(ir.skipped, [{ name: 'WdShape', why: 'a base class with no selector' }]);
  assert.deepEqual(
    ir.components.map((one) => one.name),
    ['WdRing', 'WdNote'],
  );
});

test('an element is the component whose selector asks the value its attribute holds', () => {
  const mark = (name: string, kind: string, path: string): string =>
    declared(name, `[wdMark="${kind}"]`, `<svg:path d="${path}" />`, '{ attributes: {} }');
  const source = packageOf(
    'wd-tools',
    [
      mark('WdArrowMark', 'arrow', 'M0 0L4 4'),
      mark('WdCrossMark', 'cross', 'M4 0L0 4'),
      declaration(
        'class WdTool',
        'Component',
        drawn(
          'wd-tool',
          '<button><svg wdMark="cross"></svg><svg [attr.wdMark]="kind"></svg></button>',
        ),
        ["kind = 'arrow';"],
      ),
    ],
    ['WdArrowMark', 'WdCrossMark', 'WdTool'],
  );
  const [button] = componentIn(irOfPackage(source), 'WdTool').template;
  assert.ok(button?.kind === 'element', 'WdTool draws its button');
  const drawnMarks = button.children.map((child) => (child.kind === 'component' ? child.name : ''));
  // Failed while a selector was read by its attribute's name alone: both were `WdArrowMark`, the
  // first component of that attribute. One whose value the template binds is still the first.
  assert.deepEqual(drawnMarks, ['WdCrossMark', 'WdArrowMark']);
});

test('a binding of the whole style is drawn: an object of properties, or the text of declarations', async () => {
  const source = packageOf(
    'wd-bars',
    [
      declaration(
        'class WdBar',
        'Component',
        [
          ...drawn('wd-bar', '<i></i>'),
          'inputs: { frame: "frame" }',
          'host: { properties: { "style": "frame" } }',
        ],
        ['frame = null;'],
      ),
    ],
    ['WdBar'],
  );
  const compiled = describeIr(irOfPackage(source), noValues);
  const [first] = compiledIn(compiled, 'WdBar').examples;
  assert.ok(first, 'WdBar has an example');
  const draw = (frame: string): Promise<string> =>
    drawCopy(compiled, 'WdBar', { ...first, code: `<WdBar frame=${frame} />` });
  // Failed while only a binding of one property was written: the root held no style, and a copy
  // sized by its style alone drew nothing.
  assert.match(
    await draw('{{ height: "1rem", "min-width": "2px", gap: null }}'),
    /^<wd-bar[^>]* style="height:1rem;min-width:2px"/,
  );
  assert.match(
    await draw('"height: 1rem; color: red"'),
    /^<wd-bar[^>]* style="height:1rem;color:red"/,
  );
});

test('a binding of the whole class is drawn: a text, a list of names, or an object of names that hold', async () => {
  const fields = [
    ...drawn('wd-tag', '<i></i>'),
    'inputs: { look: "look" }',
    'host: { properties: { "class": "look" } }',
  ];
  const source = packageOf(
    'wd-tags',
    [declaration('class WdTag', 'Component', fields, ['look = null;'])],
    ['WdTag'],
  );
  const compiled = describeIr(irOfPackage(source), noValues);
  const [first] = compiledIn(compiled, 'WdTag').examples;
  assert.ok(first, 'WdTag has an example');
  const draw = (look: string): Promise<string> =>
    drawCopy(compiled, 'WdTag', { ...first, code: `<WdTag look=${look} />` });
  assert.match(await draw('"wd-a wd-b"'), /^<wd-tag[^>]* class="wd-a wd-b"/);
  // Failed while only a text was read as a class: the root held none of the list's names.
  assert.match(await draw('{["wd-a", "wd-b"]}'), /^<wd-tag[^>]* class="wd-a wd-b"/);
  assert.match(await draw('{{ "wd-a": true, "wd-b": false }}'), /^<wd-tag[^>]* class="wd-a"/);
});

test("a component's own element is named by its tag in its styles; one that stands on a plain tag keeps them", () => {
  const styles = ':host { display: block; } :host(.wd-tall) b { top: 0; }';
  const source = packageOf(
    'wd-sheets',
    [
      declaration('class WdPage', 'Component', drawn('wd-page', '<b></b>', styles)),
      declaration('class WdLine', 'Component', drawn('p[wdLine]', '<b></b>', styles)),
    ],
    ['WdPage', 'WdLine'],
  );
  const ir = irOfPackage(source);
  // Failed while the copy's sheet held `:host`, which matches nothing there: its root had no look.
  assert.deepEqual(componentIn(ir, 'WdPage').styles, [
    'wd-page { display: block; } wd-page:is(.wd-tall) b { top: 0; }',
  ]);
  assert.deepEqual(componentIn(ir, 'WdLine').styles, [styles]);
});

test("an outlet of a choice draws the branch its test picks: the template's own part by its name", async () => {
  const template =
    '<ng-template #plain><ng-content></ng-content></ng-template>' +
    '<ng-container *ngTemplateOutlet="custom ? custom : plain"></ng-container>';
  const source = packageOf(
    'wd-panes',
    [declaration('class WdPane', 'Component', drawn('wd-pane', template), ['custom = null;'])],
    ['WdPane'],
  );
  const compiled = describeIr(irOfPackage(source), noValues);
  const [first] = compiledIn(compiled, 'WdPane').examples;
  assert.ok(first, 'WdPane has an example');
  const copy = await drawCopy(compiled, 'WdPane', { ...first, code: '<WdPane>Inside</WdPane>' });
  // Failed while an outlet of a choice was not read: the copy drew nothing where it stands.
  assert.match(copy, /^<wd-pane[^>]*>Inside<\/wd-pane>$/);
});

test('the option a template marks as chosen is the first value of its select', async () => {
  const template =
    '<select><option value="a">First</option><option selected>Second</option></select>';
  const source = packageOf(
    'wd-picks',
    [declaration('class WdPick', 'Component', drawn('wd-pick', template))],
    ['WdPick'],
  );
  const compiled = describeIr(irOfPackage(source), noValues);
  const code = compiled.files.find((file) => file.path === 'components/WdPick.tsx')?.text ?? '';
  // Failed while the option held `selected`, which React refuses there with an error.
  assert.doesNotMatch(code, /selected/);
  assert.match(code, /el\("select", \{ defaultValue: "Second" \}/);
  const [first] = compiledIn(compiled, 'WdPick').examples;
  assert.ok(first, 'WdPick has an example');
  const copy = await drawCopy(compiled, 'WdPick', { ...first, code: '<WdPick />' });
  assert.match(copy, /<option value="a">First<\/option><option selected="">Second<\/option>/);
});

test("an element a base package's component matches is that component, a part of the kit; the package's own wins a tie, and a base's component no template draws stays out", async () => {
  const base = packageOf(
    'wd-glyphs',
    [
      declaration('class WdBaseBadge', 'Component', drawn('span[wdBadge]', '<b wdBadgeDot></b>')),
      declaration('class WdBaseDot', 'Component', drawn('b[wdBadgeDot]', 'dot')),
      declaration('class WdBaseMoon', 'Component', drawn('[wdMoon]', 'base moon')),
      declaration('class WdBaseUnused', 'Component', drawn('wd-unused', 'unused')),
    ],
    ['WdBaseBadge', 'WdBaseDot', 'WdBaseMoon', 'WdBaseUnused'],
  );
  const source = packageOf(
    'wd-rates',
    [
      declaration('class WdOldBadge', 'Component', drawn('[wdBadge]', 'old')),
      declaration('class WdOldMoon', 'Component', drawn('[wdMoon]', 'own moon')),
      declaration(
        'class WdRate',
        'Component',
        drawn('wd-rate', '<div><span wdBadge></span><i wdMoon></i></div>'),
      ),
    ],
    ['WdOldBadge', 'WdOldMoon', 'WdRate'],
  );
  const ir = angularPackage.ir({ source, bases: [base] }, parser);
  const [box] = componentIn(ir, 'WdRate').template;
  assert.ok(box?.kind === 'element', 'WdRate draws its box');
  // Failed while an element matched only the package's own components: the badge was the older
  // `WdOldBadge`, and the base's component was in no copy.
  assert.deepEqual(
    box.children.map((child) => (child.kind === 'component' ? child.name : '')),
    ['WdBaseBadge', 'WdOldMoon'],
  );
  // The base's components a drawn template draws, its own template's too, and no other; parts of
  // the kit, which the package does not offer.
  assert.deepEqual(
    ir.components.filter((one) => !one.exported).map((one) => one.name),
    ['WdBaseBadge', 'WdBaseDot'],
  );
  const compiled = describeIr(ir, noValues);
  assert.deepEqual(compiledIn(compiled, 'WdBaseBadge').examples, []);
  const [first] = compiledIn(compiled, 'WdRate').examples;
  assert.ok(first, 'WdRate has an example');
  const copy = await drawCopy(compiled, 'WdRate', { ...first, code: '<WdRate />' });
  assert.match(copy, /dot/);
  assert.doesNotMatch(copy, /old/);
});
