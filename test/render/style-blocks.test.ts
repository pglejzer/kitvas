import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  decoratorStyles,
  inlineUrls,
  rebaseUrls,
  styleBlocks,
} from '../../src/render/domain/style-blocks.ts';
import { PAGE_ORIGIN, pageAddress } from '../../src/shared/index.ts';

test('blocks of another file, in order', () => {
  const text = [
    '<template><p class="a">x</p></template>',
    '<style scoped>',
    '.a { color: red; }',
    '</style>',
    "<style data-x='1' lang='scss'>",
    '$c: blue;',
    '.b { color: $c; }',
    '</style>',
    '<style lang="less" scoped>.c { d: e }</style>',
    '<style scoped lang=sass>.d</style>',
  ].join('\n');
  const blocks = styleBlocks(text);
  assert.deepEqual(
    blocks.map((block) => block.lang),
    ['css', 'scss', 'less', 'sass'],
  );
  assert.match(blocks[0]?.css ?? '', /\.a \{ color: red; \}/);
  assert.match(blocks[1]?.css ?? '', /\$c: blue;/);
  assert.deepEqual(styleBlocks('<p>no styles</p>'), []);
});

test("an Angular component's styles are the strings of its decorator, one or a list", () => {
  const one = [
    "@Component({ selector: 'app-list', template: `<ul></ul>`,",
    '  styles: `',
    '    .page-link { cursor: pointer; }',
    '    a[disabled] { opacity: 0.5; }',
    '  `,',
    '})',
  ].join('\n');
  assert.deepEqual(decoratorStyles(one), [
    {
      lang: 'css',
      css: '\n    .page-link { cursor: pointer; }\n    a[disabled] { opacity: 0.5; }\n  ',
    },
  ]);
  const list =
    '@Component({\n  styles: [`.a { color: red; }`, \'.b { content: "\\\\201C"; }\'],\n})';
  assert.deepEqual(
    decoratorStyles(list).map((block) => block.css),
    ['.a { color: red; }', '.b { content: "\\\\201C"; }'],
  );
  // Only a component's decorator holds them; files with styleUrl alone have none.
  assert.deepEqual(decoratorStyles("export const theme = { styles: 'x' };"), []);
  assert.deepEqual(decoratorStyles("@Component({ styleUrl: './a.css' })"), []);
});

// Failed while a check's pages stood at file addresses: a sheet named its files by file addresses.
test("a relative address becomes the file's page address only when its file exists", () => {
  const folder = process.platform === 'win32' ? 'C:\\proj\\src' : '/proj/src';
  const there = new Set<string>();
  const exists = (file: string): boolean => there.has(file.split('\\').join('/'));
  const root = folder.split('\\').join('/');
  there.add(`${root}/a.svg`);
  there.add(`${root}/b.png`);
  there.add(`${root}/c.woff2`);

  const out = rebaseUrls(
    [
      '.a { background: url(./a.svg); }',
      ".b { background: url('b.png'); }",
      '.c { src: url( "c.woff2?v=2#x" ); }',
      '.d { background: url(./none.svg); }',
      '.e { background: url(data:image/png;base64,AAAA); }',
      '.f { background: url("https://example.com/x.png"); }',
      '.g { filter: url(#blur); }',
      '.h { background: url(/abs/a.svg); }',
    ].join('\n'),
    folder,
    exists,
  );
  const lines = out.split('\n');
  assert.equal(lines[0], `.a { background: url("${pageAddress(`${folder}/a.svg`)}"); }`);
  assert.ok(lines[1]?.startsWith(`.b { background: url("${PAGE_ORIGIN}/`), lines[1] ?? '');
  assert.match(lines[1] ?? '', /\/b\.png"\)/);
  assert.match(lines[2] ?? '', /\/c\.woff2\?v=2#x"\)/);
  assert.equal(lines[3], '.d { background: url(./none.svg); }');
  assert.equal(lines[4], '.e { background: url(data:image/png;base64,AAAA); }');
  assert.equal(lines[5], '.f { background: url("https://example.com/x.png"); }');
  assert.equal(lines[6], '.g { filter: url(#blur); }');
  assert.equal(lines[7], '.h { background: url(/abs/a.svg); }');
});

test('a relative font or image whose file exists is inlined as a data URL', () => {
  const folder = process.platform === 'win32' ? 'C:\\proj\\src' : '/proj/src';
  const files: Record<string, string> = {
    'files/geist.woff2': 'wOF2',
    'b.png': 'PNG',
    'notes.txt': 'text',
  };
  const read = (file: string): Uint8Array | undefined => {
    const name = file
      .split('\\')
      .join('/')
      .slice(folder.split('\\').join('/').length + 1);
    const text = files[name];
    return text === undefined ? undefined : new TextEncoder().encode(text);
  };
  const out = inlineUrls(
    [
      '@font-face { src: url(./files/geist.woff2) format("woff2"); }',
      ".b { background: url('b.png?v=2#x'); }",
      '.c { background: url(./none.png); }',
      '.d { background: url(notes.txt); }',
      '.e { background: url(data:image/png;base64,AAAA); }',
      '.f { background: url("https://example.com/x.png"); }',
    ].join('\n'),
    folder,
    read,
  );
  const lines = out.split('\n');
  assert.equal(
    lines[0],
    '@font-face { src: url("data:font/woff2;base64,d09GMg==") format("woff2"); }',
  );
  assert.equal(lines[1], '.b { background: url("data:image/png;base64,UE5H"); }');
  assert.equal(lines[2], '.c { background: url(./none.png); }');
  assert.equal(lines[3], '.d { background: url(notes.txt); }');
  assert.equal(lines[4], '.e { background: url(data:image/png;base64,AAAA); }');
  assert.equal(lines[5], '.f { background: url("https://example.com/x.png"); }');
});
