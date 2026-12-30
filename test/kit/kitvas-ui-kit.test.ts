import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import type { IconShape } from '../../kits/kitvas-ui/tsx/display/Icon/icon-paths.ts';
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
  'Lightbox',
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
  'Carousel',
  'ProductCard',
  'ProductRow',
  'ScaleRange',
  'PromoTile',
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
  'SlotGrid',
  'Picture',
  'LineChart',
  'BarChart',
  'SplitBar',
  'Timeline',
  'Message',
  'FileField',
  'CodeField',
  'TagsField',
  'PasswordField',
  'TimeField',
  'Rating',
  'ColorField',
  'ChoiceCards',
  'Tree',
  'Splitter',
  'Kanban',
  'ContextMenu',
  'CommandPalette',
  'HoverCard',
  'Tour',
  'Confirm',
  'Consent',
  'Spinner',
  'Ring',
  'AvatarGroup',
  'Compare',
  'CountUp',
  'Quote',
  'DonutChart',
  'Heatmap',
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
  'light-festive',
  'dark-festive',
];

test('the kitvas UI kit is valid and has its 112 components', () => {
  assert.deepEqual(ui.issues, []);
  assert.equal(COMPONENTS.length, 112);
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
    const file = `tsx/${category}/${name}/${name}.tsx`;
    if (!existsSync(join(dir, file))) problems.push(`${name}: no ${file}`);
    const exported = new RegExp(`\\b${name}\\b[^;]*from './${category}/${name}/${name}\\.tsx'`);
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
  const files = ['scss', 'tsx'].flatMap((folder) =>
    readdirSync(join(dir, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.scss'))
      .map((file) => `${folder}/${file.replaceAll('\\', '/')}`),
  );
  assert.ok(files.length > 1);
  for (const file of files) {
    const text = read(file);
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
    pathToFileURL(join(dir, 'tsx', 'display', 'Icon', 'icon-paths.ts')).href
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

test('each component has its own folder under its category, and nothing else lies loose', () => {
  const categories = new Set<string>(ui.kit.components.map((component) => component.category));
  const names = (...folder: string[]): string[] => readdirSync(join(dir, ...folder));
  const problems: string[] = [];
  for (const name of names('tsx')) {
    if (!['index.ts', 'shared'].includes(name) && !categories.has(name)) {
      problems.push(`tsx/${name} is not a category`);
    }
  }
  for (const category of categories) {
    for (const name of names('tsx', category)) {
      if (!existsSync(join(dir, 'tsx', category, name, `${name}.tsx`))) {
        problems.push(`tsx/${category}/${name} is not a component's folder`);
      }
    }
  }
  for (const name of names('scss')) {
    if (!['index.scss', 'core', 'shared'].includes(name)) problems.push(`scss/${name} is loose`);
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
    check(TEXT, 'onGold on swatchGold', hex('onGold'), hex('swatchGold'));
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
  const helper = read('tsx', 'shared', 'reveal', 'reveal.ts');
  assert.match(helper, /prefers-reduced-motion: reduce/);
  assert.match(helper, /addEventListener\('scroll', onScroll, \{ passive: true, once: true \}\)/);
  assert.match(helper, /kit-reveal--waiting/);
  assert.match(helper, /kit-reveal--in/);
  for (const name of ['Reveal', 'RevealText']) {
    assert.match(read('tsx', 'display', name, `${name}.tsx`), /useRevealOnScroll\(ref\)/);
  }
  assert.equal(propOf('Reveal', 'effect')?.default, 'rise');
  assert.equal(propOf('RevealText', 'by')?.default, 'word');
  const sheet = read('tsx', 'display', 'Reveal', '_reveal.scss');
  assert.match(sheet, /kit-reveal--waiting/);
  assert.doesNotMatch(sheet, /transition/);
});

test('Gallery names its slides and its controls, and starts paused under reduced motion', () => {
  const source = read('tsx', 'display', 'Gallery', 'Gallery.tsx');
  assert.match(source, /aria-roledescription="carousel"/);
  assert.match(source, /aria-roledescription="slide"/);
  assert.match(source, /`\$\{number\} of \$\{count\}`/);
  for (const name of ['Previous slide', 'Next slide', 'Show slide', 'Pause', 'Play']) {
    assert.ok(source.includes(name), `no "${name}" name`);
  }
  assert.match(source, /if \(reducedMotion\(\)\) setPlaying\(false\)/);
  assert.equal(propOf('Gallery', 'seconds')?.default, 5);
  assert.match(read('tsx', 'display', 'Gallery', '_gallery.scss'), /scroll-snap-type: x mandatory/);
  for (const prop of ['previousLabel', 'nextLabel', 'playLabel', 'pauseLabel', 'slideLabel']) {
    assert.ok(propOf('Gallery', prop), `Gallery lists ${prop}`);
  }
});

test('Gallery peeks by default; without the peek one whole slide fills the track', () => {
  assert.equal(propOf('Gallery', 'peek')?.default, true);
  assert.match(read('tsx', 'display', 'Gallery', 'Gallery.tsx'), /!peek && 'kit-gallery--full'/);
  const sheet = read('tsx', 'display', 'Gallery', '_gallery.scss');
  assert.match(sheet, /&--full &__track \{\s*padding-inline: 0;/);
  assert.match(sheet, /&--full &__slide \{\s*flex-basis: 100%;/);
});

test('Carousel with columns shows that many items and the edge of the next from 1280 px', () => {
  assert.ok(propOf('Carousel', 'columns'), 'Carousel lists columns');
  const source = read('tsx', 'display', 'Carousel', 'Carousel.tsx');
  assert.match(source, /columns\?: 3 \| 4 \| 5 \| 6/);
  assert.match(source, /'--_columns': columns/);
  assert.match(
    read('tsx', 'display', 'Carousel', '_carousel.scss'),
    /@media \(min-width: 1280px\) \{\s*&--columns &__item \{\s*flex-basis: calc\(\(100% - var\(--_columns\) \* var\(--kit-space-16\)\) \/ \(var\(--_columns\) \+ 0\.2\)\);/,
  );
});

test('Carousel has a line over its track: the head, then the arrows', () => {
  const source = read('tsx', 'display', 'Carousel', 'Carousel.tsx');
  assert.match(source, /head \|\| behind \|\| ahead/);
  assert.ok(source.indexOf('kit-carousel__line') < source.indexOf('kit-carousel__track'));
  assert.equal(propOf('Carousel', 'head')?.type, 'node');
  const sheet = read('tsx', 'display', 'Carousel', '_carousel.scss');
  assert.match(sheet, /&:not\(:has\(> \.kit-carousel__head\)\) \{\s*display: none;/);
});

test('a solid Badge is a filled tone without a line or a dot, and ProductCard draws its badges so', () => {
  assert.equal(propOf('Badge', 'solid')?.default, false);
  const sheet = read('tsx', 'display', 'Badge', '_badge.scss');
  assert.match(sheet, /swatch-gold\);\s*color: var\(--kit-color-on-gold\);/);
  assert.match(sheet, /&::before \{\s*content: none;/);
  const card = read('tsx', 'display', 'ProductCard', 'ProductCard.tsx');
  assert.match(card, /<Badge\b[^>]* solid>/);
});

test('Price stands its first earlier price off the amount, and the small amount is 2xl', () => {
  const sheet = read('tsx', 'display', 'Price', '_price.scss');
  assert.match(sheet, /:not\(\.kit-price__was\) \+ & \{\s*margin-top: var\(--kit-space-4\);/);
  assert.match(sheet, /&--sm \{\s*--_amount-size: var\(--kit-font-size-2xl\);/);
});

test('PromoTile with a cut-out is a low tile on a phone', () => {
  const sheet = read('tsx', 'display', 'PromoTile', '_promo-tile.scss');
  assert.match(sheet, /gap: var\(--kit-space-8\);\s*padding: var\(--kit-space-16\);/);
  assert.match(sheet, /max-inline-size: 62%;/);
});

test("ProductCard's title takes two lines whatever its length, so the prices of a row line up", () => {
  const sheet = read('tsx', 'display', 'ProductCard', '_product-card.scss');
  assert.match(sheet, /min-height: 2lh;/);
  assert.match(sheet, /-webkit-line-clamp: 2;/);
  // A narrow card keeps two lines for its badges, at the bottom.
  assert.match(sheet, /@container \(max-width: 16rem\) \{\s*align-content: flex-end;/);
});

test('a grid split by lines draws every edge of a cell, so a last row that is not full is closed', () => {
  const mixin = read('scss', 'core', '_mixins.scss').split('@mixin lines')[1]?.split('@mixin')[0];
  assert.match(mixin ?? '', /gap: 1px;/);
  assert.match(mixin ?? '', /margin: -1px;/);
  assert.match(mixin ?? '', /border: 1px solid var\(--kit-color-line\);/);
});

test('Carousel scrolls by whole items, hands the focus to the other arrow and has none on a phone', () => {
  const source = read('tsx', 'display', 'Carousel', 'Carousel.tsx');
  assert.match(source, /new ResizeObserver\(measure\)/);
  assert.match(source, /behavior: reducedMotion\(\) \? 'auto' : 'smooth'/);
  assert.match(source, /heir\.current = next/);
  assert.match(source, /heir\.current = previous/);
  assert.equal(propOf('Carousel', 'itemWidth')?.default, 'md');
  const sheet = read('tsx', 'display', 'Carousel', '_carousel.scss');
  assert.match(sheet, /scroll-snap-type: x proximity/);
  assert.match(sheet, /@media \(max-width: 767px\) \{\s*display: none;/);
});

test('ProductCard holds one link that covers the card, and Price draws its earlier prices', () => {
  const source = read('tsx', 'display', 'ProductCard', 'ProductCard.tsx');
  assert.equal(source.match(/<Link\b/g)?.length, 1);
  assert.match(source, /<Link href=\{href\} cover/);
  assert.match(source, /<Price\b[^>]*was=\{was\}/);
  assert.match(read('tsx', 'display', 'Price', 'Price.tsx'), /<s>\{earlier\.amount\}<\/s>/);
  assert.match(read('tsx', 'display', 'Price', 'Price.tsx'), /kit-price__saved/);
  assert.ok(propOf('Price', 'size')?.values?.includes('sm'), 'size lists sm');
  assert.equal(propOf('Picture', 'fit')?.default, 'cover');
});

test("a photo made on white, and a print, stand on the theme's light ground in every theme", () => {
  assert.equal(propOf('Picture', 'ground')?.default, 'none');
  const sheet = read('tsx', 'display', 'Picture', '_picture.scss');
  assert.match(
    sheet,
    /&--print:has\(\.kit-picture__image\),\s*&--white:has\(\.kit-picture__image\) \{\s*isolation: isolate;\s*background: var\(--kit-inverse-ink\);/,
  );
  assert.match(
    sheet,
    /&:where\(\[data-opt-theme\*="dark"\] \*\) \{\s*background: var\(--kit-inverse-canvas\);/,
  );
  assert.match(sheet, /mix-blend-mode: multiply;/);
  const card = read('tsx', 'display', 'ProductCard', 'ProductCard.tsx');
  assert.match(card, /<Picture\b[^>]*ground="white"/);
});

test('PromoTile is covered by its one link, rings inside itself, and ProductCard takes an action', () => {
  const source = read('tsx', 'display', 'PromoTile', 'PromoTile.tsx');
  assert.equal(source.match(/<Link\b/g)?.length, 1);
  assert.match(source, /<Link href=\{href\} cover/);
  assert.match(source, /tone === 'dark' && 'kit-inverse'/);
  assert.match(source, /<Picture\b[^>]*ground="white"/);
  assert.equal(propOf('PromoTile', 'tone')?.default, 'soft');
  assert.equal(propOf('PromoTile', 'side')?.default, false);
  assert.equal(propOf('PromoTile', 'level')?.default, 3);
  assert.equal(propOf('PromoTile', 'cutout')?.default, false);
  const sheet = read('tsx', 'display', 'PromoTile', '_promo-tile.scss');
  assert.match(sheet, /container-type: inline-size;/);
  assert.match(sheet, /outline-offset: -4px;/);
  assert.match(sheet, /&::after \{\s*z-index: 1;/);
  assert.match(
    sheet,
    /background: var\(--kit-color-accent\);\s*color: var\(--kit-color-on-accent\);/,
  );
  assert.equal(propOf('ProductCard', 'action')?.type, 'node');
});

test('Marquee draws its content twice, hides and inerts the second copy, and names its button', () => {
  const source = read('tsx', 'display', 'Marquee', 'Marquee.tsx');
  assert.equal(source.match(/\{children\}/g)?.length, 2);
  assert.match(source, /aria-hidden="true" inert/);
  assert.match(source, /`Pause \$\{label\}`/);
  assert.match(source, /`Play \$\{label\}`/);
  assert.equal(propOf('Marquee', 'seconds')?.default, 40);
  assert.match(
    read('tsx', 'display', 'Marquee', '_marquee.scss'),
    /prefers-reduced-motion: reduce/,
  );
});

test('Text and Heading reach 9xl, and the display sizes take the display line height and a tighter tracking', () => {
  const sizes = ['6xl', '7xl', '8xl', '9xl'];
  for (const name of ['Text', 'Heading']) {
    const values = propOf(name, 'size')?.values ?? [];
    for (const size of sizes) {
      assert.ok(values.includes(size), `${name} lists ${size}`);
      assert.ok(read('tsx', 'typography', name, `${name}.tsx`).includes(`'${size}'`));
    }
  }
  const sheet = read('scss', 'shared', '_type-scale.scss');
  for (const size of sizes) assert.match(sheet, new RegExp(`--kit-font-size-${size}`));
  assert.match(sheet, /line-height: var\(--kit-line-height-display\);\s*letter-spacing: -/);
});

test('Button takes a pill shape for the button and the link form, with a full radius', () => {
  assert.deepEqual(propOf('Button', 'shape')?.values, ['pill']);
  const source = read('tsx', 'action', 'Button', 'Button.tsx');
  assert.equal(source.match(/classes\(variant, size, tone, shape, className\)/g)?.length, 2);
  assert.match(
    read('tsx', 'action', 'Button', '_button.scss'),
    /&--pill \{\s*border-radius: var\(--kit-radius-full\)/,
  );
});

test('a trailing Link icon is hidden, kept with the last word, and slides only without reduced motion', () => {
  assert.deepEqual(propOf('Link', 'trailing')?.values, ['arrow', 'chevron']);
  const source = read('tsx', 'action', 'Link', 'Link.tsx');
  assert.match(source, /external\?: false;\s*[\s\S]*trailing: 'arrow' \| 'chevron'/);
  assert.match(source, /'arrow-right' : 'chevron-right'/);
  const sheet = read('tsx', 'action', 'Link', '_link.scss');
  assert.match(sheet, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*translateX/);
  assert.doesNotMatch(sheet.replace(/@media[\s\S]*$/, ''), /translateX/);
});

test('Inverse stays dark in both themes with scheme dark, keyed on the dark theme attribute', () => {
  assert.equal(propOf('Inverse', 'scheme')?.default, 'flip');
  assert.deepEqual(propOf('Inverse', 'scheme')?.values, ['flip', 'dark']);
  assert.match(read('tsx', 'layout', 'Inverse', 'Inverse.tsx'), /kit-inverse--dark/);
  assert.match(
    read('tsx', 'layout', 'Inverse', '_inverse.scss'),
    /\.kit-inverse--dark:not\(\[data-opt-theme\*="dark"\] \*\)/,
  );
});

test('RevealText keeps the characters of a word in one unbreakable wrapper and can play on load', () => {
  assert.equal(propOf('RevealText', 'on')?.default, 'scroll');
  assert.deepEqual(propOf('RevealText', 'on')?.values, ['scroll', 'load']);
  assert.match(read('tsx', 'display', 'RevealText', 'RevealText.tsx'), /kit-reveal-text__word/);
  // What played on load is never hidden again by the first scroll.
  assert.match(
    read('tsx', 'shared', 'reveal', 'reveal.ts'),
    /classList\.contains\('kit-reveal--in'\)/,
  );
  assert.match(
    read('tsx', 'display', 'RevealText', '_reveal-text.scss'),
    /&__word \{\s*display: inline-block;\s*white-space: nowrap;/,
  );
});

test('Disclosure is a native details with a plus that turns only without reduced motion, and CodeBlock copies on request', () => {
  const disclosure = read('tsx', 'display', 'Disclosure', 'Disclosure.tsx');
  assert.match(disclosure, /<details\s+\{\.\.\.rest\}/);
  assert.match(disclosure, /<summary/);
  assert.match(disclosure, /name="plus"/);
  const sheet = read('tsx', 'display', 'Disclosure', '_disclosure.scss');
  assert.match(sheet, /& \+ & \{\s*border-top: 1px solid var\(--kit-color-line\)/);
  assert.match(sheet, /mixins\.focus-ring/);
  assert.match(sheet, /@media \(prefers-reduced-motion: no-preference\)[\s\S]*rotate: 45deg/);
  const code = read('tsx', 'typography', 'CodeBlock', 'CodeBlock.tsx');
  assert.match(code, /navigator\.clipboard\.writeText\(code\)/);
  assert.match(code, /copyLabel \? \(/);
  assert.match(code, /'check' : 'copy'/);
  assert.match(code, /role="status"/);
  assert.match(code, /'Copied'/);
  assert.match(
    read('tsx', 'typography', 'CodeBlock', '_code-block.scss'),
    /border-left: 2px solid var\(--kit-color-line-strong\)/,
  );
});

test('the grid collapses at the widths kitvas checks, 768 and 1024 px', () => {
  const sheet = read('tsx', 'layout', 'Grid', '_grid.scss');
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
  const source = read('tsx', 'action', 'Link', 'Link.tsx');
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
  const sheet = read('tsx', 'layout', 'Card', '_card.scss');
  const panel = /&:where\(\s*:not\(([^{]*?)\)\s*\)\s*\{([^}]*)\}/.exec(sheet);
  assert.ok(panel, 'a rule makes a Card in a light theme a panel');
  assert.match(panel[1] ?? '', /\[data-opt-theme\*="dark"\] \*/);
  assert.match(panel[1] ?? '', /\.kit-inverse \*/);
  assert.doesNotMatch(panel[1] ?? '', /\.kit-card \*|\.kit-island \*/);
  assert.match(panel[2] ?? '', /--_edge:\s*var\(--kit-color-line\)/);
  assert.match(panel[2] ?? '', /background:\s*var\(--kit-color-panel\)/);
  assert.match(sheet, /&--low \{\s*--_edge: transparent/);
});

test('in a dark theme and a dark Inverse a Card in a Card has an edge of ink, the outer one none', () => {
  const sheet = read('tsx', 'layout', 'Card', '_card.scss');
  const nested = /&:where\(\.kit-card \*\):where\(([^)]*)\)\s*\{([^}]*)\}/.exec(sheet);
  assert.ok(nested, 'a rule gives a Card in a Card an edge');
  assert.match(nested[1] ?? '', /\[data-opt-theme\*="dark"\] \*/);
  assert.match(nested[1] ?? '', /\.kit-inverse \*/);
  assert.match(nested[2] ?? '', /--_edge:\s*var\(--kit-color-line\)/);
  // The outer card keeps none: the base is transparent, and the rule needs a card around.
  assert.match(sheet, /\.kit-card \{[^}]*--_edge: transparent/);
  // It comes before the shadow cards, which keep their shadow as the edge, and has no weight.
  assert.ok(sheet.indexOf(nested[0]) < sheet.indexOf('&--low {'));
  assert.match(sheet, /&--island \{\s*--_edge: transparent/);
  // The light rule is unchanged: it still excludes a dark theme and a dark Inverse.
  assert.match(sheet, /&:where\(:not\(\[data-opt-theme\*="dark"\] \*, \.kit-inverse \*\)\)/);
});

test('a Bar in a Band has no line and no ground of its own, a Bar elsewhere keeps both', () => {
  const sheet = read('tsx', 'layout', 'Bar', '_bar.scss');
  const bar = /\.kit-bar \{([\s\S]*?)\n\}/.exec(sheet);
  assert.ok(bar, 'the Bar rule exists');
  assert.match(bar[1] ?? '', /\n {2}border-bottom: 1px solid var\(--kit-color-line\)/);
  assert.match(bar[1] ?? '', /\n {2}background: var\(--kit-color-panel\)/);
  const inBand = /&:where\(\.kit-band \*\) \{([^}]*)\}/.exec(bar[1] ?? '');
  assert.ok(inBand, 'a rule for a Bar in a Band, with no weight');
  assert.match(inBand[1] ?? '', /border-bottom:\s*0/);
  assert.match(inBand[1] ?? '', /background:\s*transparent/);
  assert.match(component('Bar').description, /Band as=.*header/);
  assert.doesNotMatch(propOf('Button', 'shape')?.description ?? '', /main action/);
});

test('a field, a track and an avatar rest on the light theme white, never on a step of fill alone', () => {
  for (const file of [
    'scss/shared/_field.scss',
    'tsx/input/SegmentedControl/_segmented-control.scss',
    'tsx/display/Avatar/_avatar.scss',
  ]) {
    const sheet = read(file);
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
  const sheet = read('tsx', 'overlay', 'Dialog', '_dialog.scss');
  assert.match(sheet, /width: min\(var\(--kit-size-dialog\),/);
  assert.doesNotMatch(sheet, /--kit-size-measure/);
});
