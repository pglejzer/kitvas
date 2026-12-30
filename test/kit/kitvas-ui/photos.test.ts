import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ComponentType } from 'react';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';

// Picture and Lightbox, bundled from their source and drawn by React's server renderer.
const ROOTS = [PLUGIN_ROOT];
const esbuild = await loadDep<typeof import('esbuild')>('esbuild', ROOTS);
const React = await loadDep<typeof import('react')>('react', ROOTS);
const jsxRuntime = await loadDep<typeof import('react/jsx-runtime')>('react/jsx-runtime', ROOTS);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  ROOTS,
);

type Props = Record<string, unknown>;

const kitDir = join(PLUGIN_ROOT, 'kits', 'kitvas-ui');
const built = await esbuild.build({
  stdin: {
    contents: [
      "export { Picture } from './tsx/display/Picture/Picture.tsx';",
      "export { Lightbox } from './tsx/overlay/Lightbox/Lightbox.tsx';",
    ].join('\n'),
    resolveDir: kitDir,
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'cjs',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  logLevel: 'silent',
});
const box = { exports: {} as Record<'Picture' | 'Lightbox', ComponentType<Props>> };
new Function('module', 'exports', 'require', built.outputFiles[0]?.text ?? '')(
  box,
  box.exports,
  (id: string) => (id === 'react' ? React : jsxRuntime),
);
const { Picture, Lightbox } = box.exports;

const html = (type: ComponentType<Props>, props: Props): string =>
  renderToStaticMarkup(React.createElement(type, props));

const photo = { label: 'A tent', src: 'tent.jpg' };

test('Picture takes its own proportions or the height of its place, also without a photo', () => {
  const own = html(Picture, { ...photo, ratio: 'own', loading: 'lazy' });
  assert.ok(own.includes('kit-picture--own') && own.includes('--_ratio:3/2'));
  assert.ok(own.includes('loading="lazy"'));
  assert.ok(html(Picture, { label: 'A tent', ratio: 'fill' }).includes('kit-picture--fill'));
  assert.ok(html(Picture, { ...photo, ratio: '2/1' }).includes('--_ratio:2/1'));
  const sheet = readFileSync(join(kitDir, 'tsx', 'display', 'Picture', '_picture.scss'), 'utf8');
  assert.match(sheet, /&--own:has\(\.kit-picture__image\) \{\s*display: block;/);
  assert.match(sheet, /&--fill \{\s*aspect-ratio: auto;\s*block-size: 100%;/);
});

test('a Picture that is pressed is one button named by its label', () => {
  for (const props of [photo, { label: 'A tent' }]) {
    const markup = html(Picture, { ...props, onPress: () => {} });
    assert.equal(markup.match(/<button/g)?.length, 1);
    assert.match(markup, /<button type="button" class="kit-picture__press" aria-label="A tent">/);
    assert.ok(!markup.includes('role="img"') && !markup.includes('alt="A tent"'));
  }
  assert.ok(!html(Picture, photo).includes('<button'));
});

test('a pressed Picture answers the pointer and rings inside its own box', () => {
  const styles = readFileSync(join(kitDir, 'tsx', 'display', 'Picture', '_picture.scss'), 'utf8');
  assert.match(styles, /@media \(hover: hover\) \{\s*&:hover \{\s*background: color-mix\(/);
  assert.match(
    styles,
    /@media \(prefers-reduced-motion: no-preference\) \{\s*transition: background-color var\(--kit-motion-fast\)/,
  );
  assert.match(styles, /&:focus-visible \{\s*@include mixins\.focus-ring;\s*outline-offset: -2px;/);
});

const photos = [
  { src: 'one.jpg', label: 'The bench' },
  { src: 'two.jpg', label: 'The wall' },
  { src: 'three.jpg', label: 'The door' },
];
const open = { title: 'Workshop', photos, onMove: () => {}, onClose: () => {} };

test('Lightbox shows the photo of the index with a polite count between its two buttons', () => {
  const markup = html(Lightbox, { ...open, index: 2 });
  assert.ok(markup.includes('src="three.jpg"') && markup.includes('alt="The door"'));
  assert.match(markup, /<p class="kit-lightbox__count" aria-live="polite">3 of 3<\/p>/);
  assert.ok(markup.includes('aria-label="Previous photo"'));
  assert.ok(markup.includes('aria-label="Next photo"'));
  assert.ok(markup.includes('kit-dialog--wide'));
});

test('Lightbox of one photo has no buttons and no count', () => {
  const markup = html(Lightbox, { ...open, photos: photos.slice(0, 1), index: 0 });
  assert.ok(!markup.includes('kit-lightbox__move') && !markup.includes('1 of 1'));
});

test('Lightbox moves with the arrow keys and goes round at the ends of the set', () => {
  const source = readFileSync(join(kitDir, 'tsx', 'overlay', 'Lightbox', 'Lightbox.tsx'), 'utf8');
  assert.match(source, /onMove\(\(shown \+ way \+ photos\.length\) % photos\.length\)/);
  assert.match(source, /move\(event\.key === 'ArrowLeft' \? -1 : 1\)/);
  assert.match(source, /const shown = index \?\? last;/);
});
