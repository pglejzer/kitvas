import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import type { IconShape } from '../../kits/kitvas-ui/tsx/display/icon-paths.ts';
import { createFolderKitStore } from '../../src/kit/adapters/folder-store.ts';
import { cssVarName, type FlatToken, requireKit } from '../../src/kit/index.ts';
import { PLUGIN_ROOT, resolveDep } from '../../src/shared/index.ts';
import { FONT_FACES, FONT_PACKAGE } from '../../src/studio/pages/fonts.ts';
import { contrastRatio, laidOver } from '../../src/studio/theme/contrast.ts';
import { THEME_COLORS } from '../../src/studio/theme/tokens.ts';

const dir = join(PLUGIN_ROOT, 'kits', 'kitvas-ui');
const read = (...parts: string[]): string => readFileSync(join(dir, ...parts), 'utf8');
const ui = requireKit(createFolderKitStore(join(PLUGIN_ROOT, 'kits')), 'kitvas-ui');

const COMPONENTS = [
  'Button',
  'IconButton',
  'Link',
  'Text',
  'Heading',
  'Kbd',
  'Stack',
  'Grid',
  'Card',
  'Island',
  'Group',
  'Row',
  'Separator',
  'Bar',
  'Inverse',
  'Band',
  'Input',
  'Textarea',
  'Search',
  'Select',
  'DateField',
  'Stepper',
  'Checkbox',
  'Radio',
  'Switch',
  'Slider',
  'SegmentedControl',
  'Tabs',
  'Nav',
  'NavDrawer',
  'Menu',
  'Breadcrumbs',
  'Pagination',
  'Dialog',
  'Popover',
  'Tooltip',
  'Toast',
  'Alert',
  'Icon',
  'Badge',
  'Chip',
  'Pill',
  'Count',
  'Dot',
  'Swatch',
  'Avatar',
  'Table',
  'Progress',
  'EmptyState',
  'Price',
  'List',
  'Marquee',
  'Reveal',
  'RevealText',
  'Gallery',
  'Disclosure',
  'CodeBlock',
  'DescriptionList',
  'Meter',
  'Stat',
  'Figures',
  'Skeleton',
  'Combobox',
  'DateRange',
  'FieldGroup',
  'RangeSlider',
  'AppShell',
  'Container',
  'PageHeader',
  'Steps',
  'Drawer',
  'Toaster',
  'TimeGrid',
  'Calendar',
  'LineChart',
  'BarChart',
  'SplitBar',
  'Timeline',
  'Message',
];

const THEMES = [
  'light',
  'dark',
  'light-teal',
  'dark-teal',
  'light-coral',
  'dark-coral',
  'light-rose',
  'dark-rose',
];

test('the kitvas UI kit is valid and has its 79 components', () => {
  assert.deepEqual(ui.issues, []);
  assert.equal(COMPONENTS.length, 79);
  assert.deepEqual(
    ui.kit.components.map((component) => component.name).sort(),
    [...COMPONENTS].sort(),
  );
  assert.equal(ui.themes.default, 'light');
  assert.deepEqual(
    ui.themes.list.map((theme) => theme.id),
    THEMES,
  );
});

test('every catalog component has a source file, an export and an example that uses it', () => {
  const index = read('tsx', 'index.ts');
  const problems: string[] = [];
  for (const component of ui.kit.components) {
    const { name, category } = component;
    // A category that outgrows its folder keeps a group in a subfolder: `tsx/display/charts/`.
    const file = `tsx/${category}/${name}.tsx`;
    const grouped = readdirSync(join(dir, 'tsx', category), { withFileTypes: true })
      .filter((item) => item.isDirectory())
      .map((item) => `tsx/${category}/${item.name}/${name}.tsx`);
    if (![file, ...grouped].some((path) => existsSync(join(dir, path)))) {
      problems.push(`${name}: no ${file}, nor in a group folder of it`);
    }
    const exported = new RegExp(
      `\\b${name}\\b[^;]*from './${category}/(?:[a-z-]+/)?${name}\\.tsx'`,
    );
    if (!exported.test(index)) {
      problems.push(`${name}: not exported from tsx/index.ts`);
    }
    if (component.examples.length < 2) problems.push(`${name}: fewer than two examples`);
    for (const example of component.examples) {
      if (!example.code.includes(`<${name}`)) {
        problems.push(`${name}: "${example.title}" does not use it`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("styles use only custom properties that are tokens or the kit's locals", () => {
  const tokens = new Set(ui.tokens.map((token) => cssVarName(token.path)));
  const studio = read('scss', 'core', '_studio.scss');
  const unknown = new Set<string>();
  const files = readdirSync(join(dir, 'scss'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.scss'))
    .map((file) => file.replaceAll('\\', '/'));
  assert.ok(files.length > 1);
  for (const file of files) {
    const text = read('scss', file);
    for (const match of text.matchAll(/--kit-[a-z0-9-]+/g)) {
      if (!tokens.has(match[0])) unknown.add(`${file}: ${match[0]}`);
    }
    // A shadow or the easing curve is written once, in the generated partial.
    for (const match of text.matchAll(/--_(?:shadow-[a-z]+|ease-out)\b/g)) {
      if (!studio.includes(`${match[0]}:`)) unknown.add(`${file}: ${match[0]}`);
    }
  }
  assert.deepEqual([...unknown], []);
});

test('the icon names of the catalog are the icons that are drawn, each inside the grid', async () => {
  const drawn = (await import(
    pathToFileURL(join(dir, 'tsx', 'display', 'icon-paths.ts')).href
  )) as {
    ICON_NAMES: string[];
    ICON_SHAPES: Record<string, readonly IconShape[]>;
  };
  assert.ok(ui.kit.icons?.source === 'component');
  assert.deepEqual([...drawn.ICON_NAMES].sort(), [...ui.kit.icons.names].sort());
  const nameProp = ui.kit.components
    .find((component) => component.name === 'Icon')
    ?.props.find((prop) => prop.name === 'name');
  assert.deepEqual(nameProp?.values, ui.kit.icons.names);

  // The studio's icons and the kit's product icons alike: a plain name, inside the 16 px grid.
  const inside = (...values: number[]): boolean => values.every((at) => at >= 1 && at <= 15);
  for (const [name, shapes] of Object.entries(drawn.ICON_SHAPES)) {
    assert.match(name, /^[a-z]+(-[a-z]+)*$/);
    for (const shape of shapes) {
      if (shape.tag === 'circle') {
        const { cx, cy, r } = shape;
        assert.ok(inside(cx - r, cx + r, cy - r, cy + r), `${name}: a circle leaves the grid`);
      } else if (shape.tag === 'rect') {
        const { x, y, width, height } = shape;
        assert.ok(inside(x, y, x + width, y + height), `${name}: a rect leaves the grid`);
      } else {
        const start = /^M([0-9.]+) ([0-9.]+)/.exec(shape.d);
        assert.ok(start, `${name}: a path does not start with a point`);
        assert.ok(
          inside(Number(start[1]), Number(start[2])),
          `${name}: a path starts off the grid`,
        );
      }
    }
  }
});

test('components and styles sit in a folder per category, never loose', () => {
  const categories = new Set<string>(ui.kit.components.map((component) => component.category));
  const problems: string[] = [];
  const entries = { tsx: 'index.ts', scss: 'index.scss' };
  for (const [folder, entry] of Object.entries(entries)) {
    for (const item of readdirSync(join(dir, folder), { withFileTypes: true })) {
      if (item.isFile() && item.name !== entry) problems.push(`${folder}/${item.name} is loose`);
      if (item.isDirectory() && item.name !== 'core' && !categories.has(item.name)) {
        problems.push(`${folder}/${item.name}/ is not a category`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('the font files are the ones the studio serves', () => {
  for (const { file } of FONT_FACES) {
    const served = readFileSync(resolveDep(`${FONT_PACKAGE}/files/${file}`, [PLUGIN_ROOT]));
    assert.ok(
      readFileSync(join(dir, 'fonts', file)).equals(served),
      `${file} is the studio's file`,
    );
  }
});

type Paint = { hex: string; alpha: number };

const byte = (part: number): string =>
  Math.round(part * 255)
    .toString(16)
    .padStart(2, '0');

function paintOf(token: FlatToken | undefined): Paint | undefined {
  if (token?.type !== 'color') return undefined;
  const [red, green, blue] = token.value.components;
  return {
    hex: token.value.hex ?? `#${byte(red)}${byte(green)}${byte(blue)}`,
    alpha: token.value.alpha ?? 1,
  };
}

// The kit's colour pairs (`kits/kitvas-ui/AGENTS.md`). A component may sit on any ground in any
// theme, so each pair is measured on every ground it is allowed on.
const GROUNDS = ['canvas', 'panel', 'raised', 'pop'];
const FILLS = ['raised', 'raisedStrong', 'pressed'];
const TONES = ['fix', 'review', 'good'];
const SWATCHES = ['swatchCopper', 'swatchTeal', 'swatchCoral', 'swatchRose'];
const TEXT = 4.5;
const MARK = 3;

test("the kit's colour pairs read in every theme: text 4.5 to 1, a mark 3 to 1", () => {
  const problems: string[] = [];
  for (const theme of THEMES) {
    const own = new Map(
      [...ui.tokens, ...(ui.themeTokens[theme] ?? [])].map((token): [string, FlatToken] => [
        token.path.join('.'),
        token,
      ]),
    );
    const paint = (name: string): Paint => {
      const found = paintOf(own.get(name.includes('.') ? name : `color.${name}`));
      assert.ok(found, `${theme}: ${name} is a colour token`);
      return found;
    };
    const hex = (name: string): string => paint(name).hex;
    // A soft fill is a tone with an alpha, laid over what is under it.
    const soft = (name: string, under: string): string => {
      const laid = laidOver(hex(name), paint(name).alpha, hex(under));
      assert.ok(laid, `${theme}: ${name} lies on ${under}`);
      return laid;
    };
    const check = (least: number, what: string, front: string, behind: string): void => {
      const value = contrastRatio(front, behind);
      if (value === null || value < least)
        problems.push(`${theme}: ${what} is ${value?.toFixed(2)}`);
    };
    const under = [...new Set([...GROUNDS, ...FILLS])];

    for (const ground of under) {
      check(TEXT, `ink on ${ground}`, hex('ink'), hex(ground));
      check(TEXT, `inkMid on ${ground}`, hex('inkMid'), hex(ground));
      check(MARK, `the accent as a mark on ${ground}`, hex('accent'), hex(ground));
      const accentSoft = soft('accentSoft', ground);
      check(TEXT, `ink on accentSoft over ${ground}`, hex('ink'), accentSoft);
      check(MARK, `the accent as a mark on accentSoft over ${ground}`, hex('accent'), accentSoft);
      for (const tone of TONES) {
        const toneSoft = soft(`${tone}Soft`, ground);
        check(TEXT, `ink on ${tone}Soft over ${ground}`, hex('ink'), toneSoft);
        check(MARK, `${tone} as a mark on ${ground}`, hex(tone), hex(ground));
        check(MARK, `${tone} as a mark on ${tone}Soft over ${ground}`, hex(tone), toneSoft);
      }
    }
    if (theme.startsWith('light')) {
      // The edge of a control at rest in a light theme: `inkMid` at 0.76 over `panel`.
      const rim = laidOver(hex('inkMid'), 0.76, hex('panel'));
      assert.ok(rim, `${theme}: the rim lies on panel`);
      for (const ground of ['canvas', 'panel', 'raised'])
        check(MARK, `the rim of a control on ${ground}`, rim, hex(ground));
    }
    for (const ground of GROUNDS) {
      check(TEXT, `fix as text on ${ground}`, hex('fix'), hex(ground));
      check(TEXT, `good as text on ${ground}`, hex('good'), hex(ground));
    }
    check(TEXT, 'onAccent on accent', hex('onAccent'), hex('accent'));
    for (const tone of TONES) check(TEXT, `onTone on ${tone}`, hex('onTone'), hex(tone));
    check(TEXT, 'inverse ink on its canvas', hex('inverse.ink'), hex('inverse.canvas'));
    check(TEXT, 'inverse inkMid on its canvas', hex('inverse.inkMid'), hex('inverse.canvas'));
    check(TEXT, 'inverse ink on its pressed', hex('inverse.ink'), hex('inverse.pressed'));
    check(TEXT, 'inverse ink on its panel', hex('inverse.ink'), hex('inverse.panel'));
    // The tones and the swatches of the other theme are marks on the inverse ground.
    for (const name of [...TONES, ...SWATCHES]) {
      const mark = hex(`inverse.${name}`);
      check(MARK, `inverse ${name} as a mark on its canvas`, mark, hex('inverse.canvas'));
    }
  }
  assert.deepEqual(problems, []);
});

const component = (name: string) => {
  const found = ui.kit.components.find((entry) => entry.name === name);
  assert.ok(found, `${name} is in the catalog`);
  return found;
};
const propOf = (name: string, prop: string) =>
  component(name).props.find((entry) => entry.name === prop);

test('Button takes href and the catalog shows it in an example', () => {
  assert.ok(propOf('Button', 'href'), 'Button lists href');
  assert.ok(
    component('Button').examples.some((example) => /<Button\b[^>]*\bhref=/.test(example.code)),
    'a Button example uses href',
  );
});

test('Card takes href and the catalog shows it in an example', () => {
  assert.ok(propOf('Card', 'href'), 'Card lists href');
  assert.ok(
    component('Card').examples.some((example) => /<Card\b[^>]*\bhref=/.test(example.code)),
    'a Card example uses href',
  );
});

test('Search and SegmentedControl take hideLabel, true by default, with an example', () => {
  for (const name of ['Search', 'SegmentedControl']) {
    assert.equal(propOf(name, 'hideLabel')?.default, true, `${name} lists hideLabel, default true`);
    assert.ok(
      component(name).examples.some((example) => /\bhideLabel=\{false\}/.test(example.code)),
      `a ${name} example uses hideLabel={false}`,
    );
  }
});

test('a Menu item takes href and the catalog says so, with an example', () => {
  const items = propOf('Menu', 'items');
  assert.match(items?.description ?? '', /\bhref\b/);
  assert.ok(
    component('Menu').examples.some((example) => /\bhref:/.test(example.code)),
    'a Menu example has an item with href',
  );
});

test("Dialog's size has the value wide", () => {
  const size = propOf('Dialog', 'size');
  assert.ok(size?.values?.includes('wide'), 'size lists wide');
  assert.ok(
    component('Dialog').examples.some((example) => /size="wide"/.test(example.code)),
    'a Dialog example uses size="wide"',
  );
});

test('Alert takes live, true by default, and live={false} is the static callout', () => {
  const live = propOf('Alert', 'live');
  assert.ok(live, 'Alert lists live');
  assert.equal(String(live.default), 'true');
  assert.ok(
    component('Alert').examples.some((example) => /live=\{false\}/.test(example.code)),
    'an Alert example uses live={false}',
  );
});

test('Reveal and RevealText share one scroll helper that leaves content visible until a scroll and does nothing under reduced motion', () => {
  const helper = read('tsx', 'core', 'reveal.ts');
  assert.match(helper, /prefers-reduced-motion: reduce/);
  assert.match(helper, /addEventListener\('scroll', onScroll, \{ passive: true, once: true \}\)/);
  assert.match(helper, /kit-reveal--waiting/);
  assert.match(helper, /kit-reveal--in/);
  for (const name of ['Reveal', 'RevealText']) {
    assert.match(read('tsx', 'display', `${name}.tsx`), /useRevealOnScroll\(ref\)/);
  }
  assert.equal(propOf('Reveal', 'effect')?.default, 'rise');
  assert.equal(propOf('RevealText', 'by')?.default, 'word');
  const sheet = read('scss', 'display', '_reveal.scss');
  assert.match(sheet, /kit-reveal--waiting/);
  assert.doesNotMatch(sheet, /transition/);
});

test('Gallery names its slides and its controls, and starts paused under reduced motion', () => {
  const source = read('tsx', 'display', 'Gallery.tsx');
  assert.match(source, /aria-roledescription="carousel"/);
  assert.match(source, /aria-roledescription="slide"/);
  assert.match(source, /`\$\{index \+ 1\} of \$\{count\}`/);
  for (const name of ['Previous slide', 'Next slide', 'Show slide', 'Pause', 'Play']) {
    assert.ok(source.includes(name), `no "${name}" name`);
  }
  assert.match(source, /if \(reduced\(\)\) setPlaying\(false\)/);
  assert.equal(propOf('Gallery', 'seconds')?.default, 5);
  assert.match(read('scss', 'display', '_gallery.scss'), /scroll-snap-type: x mandatory/);
});

test('Marquee draws its content twice, hides and inerts the second copy, and names its button', () => {
  const source = read('tsx', 'display', 'Marquee.tsx');
  assert.equal(source.match(/\{children\}/g)?.length, 2);
  assert.match(source, /aria-hidden="true" inert/);
  assert.match(source, /`Pause \$\{label\}`/);
  assert.match(source, /`Play \$\{label\}`/);
  assert.equal(propOf('Marquee', 'seconds')?.default, 40);
  assert.match(read('scss', 'display', '_marquee.scss'), /prefers-reduced-motion: reduce/);
});

test('Text and Heading reach 9xl, and the display sizes take the display line height and a tighter tracking', () => {
  const sizes = ['6xl', '7xl', '8xl', '9xl'];
  for (const name of ['Text', 'Heading']) {
    const values = propOf(name, 'size')?.values ?? [];
    for (const size of sizes) {
      assert.ok(values.includes(size), `${name} lists ${size}`);
      assert.ok(read('tsx', 'typography', `${name}.tsx`).includes(`'${size}'`));
    }
  }
  const sheet = read('scss', 'typography', '_text.scss');
  for (const size of sizes) assert.match(sheet, new RegExp(`--kit-font-size-${size}`));
  assert.match(sheet, /line-height: var\(--kit-line-height-display\);\s*letter-spacing: -/);
});

test('Button takes a pill shape for the button and the link form, with a full radius', () => {
  assert.deepEqual(propOf('Button', 'shape')?.values, ['pill']);
  const source = read('tsx', 'action', 'Button.tsx');
  assert.equal(source.match(/classes\(variant, size, tone, shape, className\)/g)?.length, 2);
  assert.match(
    read('scss', 'action', '_button.scss'),
    /&--pill \{\s*border-radius: var\(--kit-radius-full\)/,
  );
});

test('a trailing Link icon is hidden, kept with the last word, and slides only without reduced motion', () => {
  assert.deepEqual(propOf('Link', 'trailing')?.values, ['arrow', 'chevron']);
  const source = read('tsx', 'action', 'Link.tsx');
  assert.match(source, /external\?: false;\s*[\s\S]*trailing: 'arrow' \| 'chevron'/);
  assert.match(source, /'arrow-right' : 'chevron-right'/);
  const sheet = read('scss', 'action', '_link.scss');
  assert.match(sheet, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*translateX/);
  assert.doesNotMatch(sheet.replace(/@media[\s\S]*$/, ''), /translateX/);
});

test('Inverse stays dark in both themes with scheme dark, keyed on the dark theme attribute', () => {
  assert.equal(propOf('Inverse', 'scheme')?.default, 'flip');
  assert.deepEqual(propOf('Inverse', 'scheme')?.values, ['flip', 'dark']);
  assert.match(read('tsx', 'layout', 'Inverse.tsx'), /kit-inverse--dark/);
  assert.match(
    read('scss', 'layout', '_surface.scss'),
    /\.kit-inverse--dark:not\(\[data-opt-theme\^="dark"\] \*\)/,
  );
});

test('RevealText keeps the characters of a word in one unbreakable wrapper and can play on load', () => {
  assert.equal(propOf('RevealText', 'on')?.default, 'scroll');
  assert.deepEqual(propOf('RevealText', 'on')?.values, ['scroll', 'load']);
  assert.match(read('tsx', 'display', 'RevealText.tsx'), /kit-reveal-text__word/);
  // What played on load is never hidden again by the first scroll.
  assert.match(read('tsx', 'core', 'reveal.ts'), /classList\.contains\('kit-reveal--in'\)/);
  assert.match(
    read('scss', 'display', '_reveal.scss'),
    /&__word \{\s*display: inline-block;\s*white-space: nowrap;/,
  );
});

test('Disclosure is a native details with a plus that turns only without reduced motion, and CodeBlock copies on request', () => {
  const disclosure = read('tsx', 'display', 'Disclosure.tsx');
  assert.match(disclosure, /<details \{\.\.\.rest\}/);
  assert.match(disclosure, /<summary/);
  assert.match(disclosure, /name="plus"/);
  const sheet = read('scss', 'display', '_disclosure.scss');
  assert.match(sheet, /& \+ & \{\s*border-top: 1px solid var\(--kit-color-line\)/);
  assert.match(sheet, /mixins\.focus-ring/);
  assert.match(sheet, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*rotate: 45deg/);
  const code = read('tsx', 'typography', 'CodeBlock.tsx');
  assert.match(code, /navigator\.clipboard\.writeText\(code\)/);
  assert.match(code, /copyLabel \? \(/);
  assert.match(code, /'check' : 'copy'/);
  assert.match(code, /role="status"/);
  assert.match(code, /'Copied'/);
  assert.match(
    read('scss', 'typography', '_code-block.scss'),
    /border-left: 2px solid var\(--kit-color-line-strong\)/,
  );
});

test('the grid collapses at the widths kitvas checks, 768 and 1024 px', () => {
  const sheet = read('scss', 'layout', '_layout.scss');
  assert.match(sheet, /max-width:\s*768px/);
  assert.match(sheet, /max-width:\s*1024px/);
  assert.doesNotMatch(sheet, /max-width:\s*(640|960)px/);
});

test('the light line reads on canvas and on panel at least as well as the dark line reads on its weaker ground', () => {
  const light = new Map(
    ui.tokens.map((token): [string, FlatToken] => [token.path.join('.'), token]),
  );
  const kitLight = (name: string): string => {
    const paint = paintOf(light.get(`color.${name}`));
    assert.ok(paint, `the kit's light ${name} is a colour`);
    return paint.hex;
  };
  const weakest = (theme: 'light' | 'dark'): number => {
    const { line, canvas, panel } =
      theme === 'light'
        ? { line: kitLight('line'), canvas: kitLight('canvas'), panel: kitLight('panel') }
        : THEME_COLORS.dark;
    const onCanvas = contrastRatio(line, canvas);
    const onPanel = contrastRatio(line, panel);
    assert.ok(onCanvas !== null && onPanel !== null, `${theme}: line and its grounds are colours`);
    return Math.min(onCanvas, onPanel);
  };
  assert.ok(
    weakest('light') >= weakest('dark'),
    `light ${weakest('light').toFixed(3)} against dark ${weakest('dark').toFixed(3)}`,
  );
});

test('an external Link keeps its icon with the last word: a word joiner comes before the icon', () => {
  const source = read('tsx', 'action', 'Link.tsx');
  const joiner = /\\u2060|⁠|&#8288;|&#x2060;|&NoBreak;/.exec(source);
  assert.ok(joiner, 'Link.tsx holds a word joiner');
  assert.ok(joiner.index < source.indexOf('<Icon'), 'the joiner comes before the Icon');
});

// Why the accent and `review` never colour text: on `raised` they fall under 4.5 to 1 in some
// theme. The day this stops being true, the rule in AGENTS.md may be loosened.
test('the accent as text would fail on a ground in some theme, so the kit never uses it', () => {
  const light = new Map(
    ui.tokens.map((token): [string, FlatToken] => [token.path.join('.'), token]),
  );
  const accent = paintOf(light.get('color.accent'));
  const raised = paintOf(light.get('color.raised'));
  assert.ok(accent && raised);
  const value = contrastRatio(accent.hex, raised.hex);
  assert.ok(value !== null && value < TEXT, `the accent on raised is ${value?.toFixed(2)}`);
});

test('in a light theme every Card is a panel with a thin line, also inside another surface', () => {
  const sheet = read('scss', 'layout', '_surface.scss');
  const panel = /&:where\(\s*:not\(([^{]*?)\)\s*\)\s*\{([^}]*)\}/.exec(sheet);
  assert.ok(panel, 'a rule makes a Card in a light theme a panel');
  assert.match(panel[1] ?? '', /\[data-opt-theme\^="dark"\] \*/);
  assert.match(panel[1] ?? '', /\.kit-inverse \*/);
  assert.doesNotMatch(panel[1] ?? '', /\.kit-card \*|\.kit-island \*/);
  assert.match(panel[2] ?? '', /--_edge:\s*var\(--kit-color-line\)/);
  assert.match(panel[2] ?? '', /background:\s*var\(--kit-color-panel\)/);
  assert.match(sheet, /&--low \{\s*--_edge: transparent/);
});

test('a field, a track and an avatar rest on the light theme white, never on a step of fill alone', () => {
  for (const [folder, file] of [
    ['input', '_field.scss'],
    ['input', '_segmented.scss'],
    ['display', '_avatar.scss'],
  ] as const) {
    const sheet = read('scss', folder, file);
    assert.match(sheet, /mixins\.rest\(/, `${file} fills through rest()`);
    assert.doesNotMatch(
      sheet,
      /background:\s*(#\{)?mixins\.quiet/,
      `${file} has no bare rest fill`,
    );
  }
});

test('the measure holds about 66 characters of running text, and a Dialog keeps its own width', () => {
  const tokens: unknown = JSON.parse(read('json', 'tokens.json'));
  const size = (name: string): unknown =>
    (tokens as { size: Record<string, { $value: unknown }> }).size[name]?.$value;
  assert.deepEqual(size('measure'), { value: 448, unit: 'px' });
  assert.deepEqual(size('dialog'), { value: 640, unit: 'px' });
  const sheet = read('scss', 'overlay', '_dialog.scss');
  assert.match(sheet, /width: min\(var\(--kit-size-dialog\),/);
  assert.doesNotMatch(sheet, /--kit-size-measure/);
});
