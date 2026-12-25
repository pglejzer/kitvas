// A project's own `.vue` files in a bundle, compiled by the project's own Vue.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { createEsbuildBundler } from '../../../src/render/adapters/esbuild-bundler.ts';
import { createSassPipeline } from '../../../src/render/adapters/sass-pipeline.ts';
import type { BundleInput } from '../../../src/render/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { JSX_RUNTIME } from '../../helpers/draft/render.ts';
import { tempProject, writeFile } from '../helpers/temp-project.ts';

const styles = createSassPipeline({ roots: [PLUGIN_ROOT] });
const bundler = createEsbuildBundler({
  roots: [PLUGIN_ROOT],
  jsxRuntime: JSX_RUNTIME,
  sass: styles,
});

after(async () => {
  await bundler.dispose();
  await styles.dispose();
});

const lines = (...text: string[]): string => `${text.join('\n')}\n`;

const TSCONFIG = lines('{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }');

/** A page of `project` that takes `names` from `src/<file>`. */
function page(project: string, file: string, names = 'Own'): BundleInput {
  const workingDir = join(project, 'work');
  mkdirSync(workingDir, { recursive: true });
  const used = names.replace(/[{}]/g, () => '');
  const source = `import ${names} from '../src/${file}';\nconsole.log(${used});\n`;
  return { workingDir, entry: { name: 'entry.tsx', source }, alias: {}, project };
}

/** The bundle of a page whose component stands in `files`; it has no errors. */
async function built(files: Record<string, string>, file: string, names?: string) {
  const output = await bundler.bundle(page(tempProject(['vue'], files), file, names));
  assert.deepEqual(output.errors, []);
  return output;
}

/** The first error of a page with the one component `text`. */
async function errorOf(text: string) {
  const { errors } = await bundler.bundle(
    page(tempProject(['vue'], { 'src/Tile.vue': text }), 'Tile.vue'),
  );
  assert.ok(errors[0]);
  return errors[0];
}

const CARD = lines(
  '<script setup lang="ts">',
  "import type { CardProps } from '@/types/card';",
  'defineProps<CardProps>();',
  'const emit = defineEmits<{ close: [] }>();',
  '</script>',
  '<template>',
  '  <button :title="title" @click="emit(\'close\')">{{ title }}</button>',
  '</template>',
);

test('props typed by an alias, through a second alias, are the ones the types declare', async () => {
  const { js } = await built(
    {
      'tsconfig.json': TSCONFIG,
      'src/types/card.ts': lines(
        "import type { Tone } from '@/types/tone';",
        'export interface CardProps {',
        '  title: string;',
        '  tone?: Tone;',
        '}',
      ),
      'src/types/tone.ts': "export type Tone = 'calm' | 'loud';\n",
      'src/Card.vue': CARD,
    },
    'Card.vue',
  );
  assert.match(js, /__name: "Card"/);
  assert.match(js, /title: \{ type: String, required: true \}/);
  assert.match(js, /tone: \{ type: String, required: false \}/);
  assert.match(js, /emits: \["close"\]/);
});

test('a plain script keeps its options and named exports and gets the render of its template', async () => {
  const { js } = await built(
    {
      'src/Chip.vue': lines(
        '<script>',
        "export const sizes = ['small', 'large'];",
        "export default { name: 'Chip', data: () => ({ count: 7 }) };",
        '</script>',
        '<template><p>Count {{ count }}</p></template>',
      ),
    },
    'Chip.vue',
    'Own, { sizes }',
  );
  assert.match(js, /\["small", "large"\]/);
  assert.match(js, /name: "Chip"/);
  assert.match(js, /__sfc__\.render = __sfc_render__/);
});

test('a file with a template alone and one with a script alone are components', async () => {
  const { js } = await built(
    {
      'src/Rule.vue': '<template><hr class="rule"></template>\n',
      'src/Bare.vue': lines(
        '<script>',
        "import Rule from './Rule.vue';",
        "export default { name: 'Bare', extends: Rule };",
        '</script>',
      ),
    },
    'Bare.vue',
  );
  assert.match(js, /name: "Bare"/);
  assert.match(js, /class: "rule"/);
});

test('the sheets of a component are scoped, named, compiled and after those of its child', async () => {
  const { js, css } = await built(
    {
      'src/Child.vue': lines(
        '<template><i class="child">c</i></template>',
        '<style>.child { top: 1px }</style>',
      ),
      'src/Panel.vue': lines(
        '<script setup>',
        "import Child from './Child.vue';",
        "const ink = 'red';",
        '</script>',
        '<template><div class="panel" :class="[$style.box, extra.gap]"><Child /></div></template>',
        '<style scoped>',
        '.panel { color: v-bind(ink) }',
        '</style>',
        '<style module>.box { left: 2px }</style>',
        '<style module="extra" lang="scss">',
        '$gap: 6px;',
        '.gap { margin: $gap; }',
        '</style>',
      ),
    },
    'Panel.vue',
  );
  const id = /\.panel\[data-v-(\w+)\]/.exec(css)?.[1];
  assert.ok(id);
  assert.ok(js.includes(`__scopeId = "data-v-${id}"`));
  assert.ok(css.includes(`color: var(--${id}-ink)`));
  assert.match(js, /useCssVars/);
  assert.ok(css.indexOf('.child') < css.indexOf('.panel'));
  assert.match(css, /margin: 6px/);
  // The name a class has in the sheet is the one the component is given.
  const box = /\.(\w*box)\b/.exec(css)?.[1];
  assert.ok(box !== undefined && js.includes(`box: "${box}"`));
  assert.match(js, /__cssModules = \{/);
  assert.match(js, /"extra": /);
});

/** A project whose build gives names without an import, two of them of modules that do not bundle. */
const GIVEN = {
  'given.d.ts': lines(
    'declare global {',
    "  const computed: typeof import('vue')['computed']",
    "  const ref: typeof import('vue')['ref']",
    "  const useNotes: typeof import('./src/notes')['useNotes']",
    "  const noteOf: typeof import('./src/note-of')['default']",
    "  const unread: typeof import('./src/unread')['unread']",
    "  const left: typeof import('./src/left')['left']",
    '}',
  ),
  'src/notes.ts': "export const useNotes = (): unknown => ref<string[]>(['milk']);\n",
  'src/note-of.js':
    "const made = ref('a note of ');\nexport default (text) => made.value + text;\n",
  'src/unread.ts': "import { x } from 'virtual:x';\nexport const unread = x;\n",
};

test('a name the build gives without an import is the export it stands for, in a template too', async () => {
  const template = "<template><p>{{ noteOf('x') }} {{ $t('y') }}</p></template>";
  const { js } = await built(
    {
      ...GIVEN,
      'src/Notes.vue': lines(
        '<script setup>',
        "import Plain from './Plain.vue';",
        'const notes = useNotes();',
        'const count = computed(() => notes.value.length);',
        '</script>',
        template.replace('<p>', () => '<Plain /><p>{{ count }}'),
      ),
      'src/Plain.vue': lines("<script>export default { name: 'Plain' };</script>", template),
    },
    'Notes.vue',
  );
  assert.match(js, /"milk"/);
  assert.match(js, /"a note of "/);
  assert.doesNotMatch(js, /_ctx\.noteOf/);
  assert.equal(js.match(/_ctx\.\$t\(/g)?.length, 2);
});

test("a project's own script, JavaScript or TypeScript, gets the names it reads", async () => {
  // Nothing else in these pages asks for Vue.
  for (const [file, names] of [
    ['note-of.js', 'Own'],
    ['notes.ts', '{ useNotes }'],
  ] as const) {
    assert.match((await built(GIVEN, file, names)).js, /client\/vue\/vue\.ts$/m);
  }
});

test('a file that reads a name whose module does not bundle fails alone, as with an import of its own', async () => {
  const project = tempProject(['vue'], {
    ...GIVEN,
    'src/Reads.vue': '<script setup>console.log(unread);</script>\n',
  });
  const { errors } = await bundler.bundle(page(project, 'Reads.vue'));
  assert.match(errors[0]?.message ?? '', /Could not resolve "virtual:x"/);
});

test('a local variable, a parameter and an import with the name of a given one keep theirs', async () => {
  const { js } = await built(
    {
      ...GIVEN,
      'src/own.ts': "export const computed = 'computed here';\n",
      'src/kept.ts': lines(
        "import { computed } from './own';",
        'const local = () => {',
        "  const ref = (text: string) => ['local', text];",
        "  return ref('x');",
        '};',
        'const handed = (useNotes: () => string) => useNotes();',
        'export default { computed, local, handed, left: 1 };',
      ),
    },
    'kept.ts',
  );
  assert.match(js, /computed here/);
  assert.match(js, /\["local", text\]/);
  assert.doesNotMatch(js, /milk|client\/vue\/vue\.ts/);
});

test("a draft's own files get no name without an import", async () => {
  const project = tempProject(['vue'], {
    ...GIVEN,
    'work/src/view.ts': 'export const own = typeof useNotes;\n',
  });
  const part = await bundler.draftPart({
    ...page(project, 'notes.ts'),
    entry: {
      name: 'entry.tsx',
      source: "import { own } from './src/view.ts';\nconsole.log(own);\n",
    },
    own: join(project, 'work', 'src'),
    icons: null,
  });
  assert.deepEqual(part.errors, []);
  assert.match(part.js, /typeof useNotes/);
  assert.deepEqual(part.outside, []);
});

test('`?style` of a file gives the sheets it has for every page, and its component does not run', async () => {
  const project = tempProject(['vue'], {
    'src/App.vue': lines(
      "<script setup>console.log('the application ran');</script>",
      '<template><main class="inner" /></template>',
      '<style lang="scss">$ink: red; body { color: $ink; }</style>',
      '<style scoped>.inner { top: 1px }</style>',
      '<style module>.named { left: 2px }</style>',
    ),
  });
  const { js, css, errors } = await bundler.bundle({
    ...page(project, 'App.vue'),
    entry: { name: 'entry.tsx', source: "import '../src/App.vue?style';\n" },
  });
  assert.deepEqual(errors, []);
  assert.match(css, /color: red/);
  assert.doesNotMatch(css, /inner|named/);
  assert.doesNotMatch(js, /the application ran/);
});

test('parts that stand in files of their own are read from there', async () => {
  const { js, css } = await built(
    {
      'tsconfig.json': TSCONFIG,
      'src/Split.vue': lines(
        '<template src="./split/view.html"></template>',
        '<script src="./split/part.js"></script>',
        '<style src="@/split/look.scss" lang="scss"></style>',
      ),
      'src/split/view.html': '<p class="split">{{ word }}</p>\n',
      'src/split/word.js': "export const word = 'apart';\n",
      'src/split/part.js': lines(
        "import { word } from './word.js';",
        "export default { name: 'Split', data: () => ({ word }) };",
      ),
      'src/split/_pad.scss': '$pad: 9px;\n',
      'src/split/look.scss': "@use 'pad';\n.split { padding: pad.$pad; }\n",
    },
    'Split.vue',
  );
  assert.match(js, /name: "Split"/);
  assert.match(js, /"apart"/);
  assert.match(js, /class: "split"/);
  assert.match(css, /padding: 9px/);
});

test('an error of a template, a script or a sheet stands at its line of the file', async () => {
  const template = await errorOf(lines('<template>', '  <p>one</b>', '</template>'));
  assert.equal(template.file, '../src/Tile.vue');
  assert.equal(template.line, 2);
  assert.ok(template.column > 0);

  const script = await errorOf(
    lines('<template><p /></template>', '<script setup>', 'const size = ;', '</script>'),
  );
  assert.equal(script.file, '../src/Tile.vue');
  assert.deepEqual([script.line, script.column], [3, 14]);
  assert.match(script.message, /Unexpected token/);

  const sheet = await errorOf(
    lines('<template><p /></template>', '<style lang="scss">', '', 'p { top: $none; }', '</style>'),
  );
  assert.equal(sheet.file, '../src/Tile.vue');
  assert.equal(sheet.line, 4);
  assert.match(sheet.message, /Undefined variable/);
});

test('what cannot be compiled says so', async () => {
  const jsx = await errorOf('<script lang="tsx">\nexport default {};\n</script>\n');
  assert.match(jsx.message, /lang="tsx"/);
  const less = await errorOf(
    lines('<template><p /></template>', '<style lang="less">p { top: 1px }</style>'),
  );
  assert.match(less.message, /Cannot find module 'less'/);
  const gone = await errorOf('<template src="./gone.html"></template>\n');
  assert.match(gone.message, /\.\/gone\.html/);
});

test('a session builds a file again when it, its types or its sheet changed', async () => {
  const project = tempProject(['vue'], {
    'tsconfig.json': TSCONFIG,
    'src/types/card.ts': 'export interface CardProps { title: string }\n',
    'src/Card.vue': `${CARD}<style src="./card.scss" lang="scss"></style>\n`,
    'src/card.scss': "@use 'pad';\nbutton { padding: pad.$pad; }\n",
    'src/_pad.scss': '$pad: 3px;\n',
  });
  const session = bundler.session();
  const again = async (): Promise<string> => {
    const { js, css, errors } = await session.bundle(page(project, 'Card.vue'));
    assert.deepEqual(errors, []);
    return js + css;
  };
  try {
    const first = await again();
    assert.match(first, /padding: 3px/);
    assert.equal(await again(), first);
    writeFile(project, 'src/types/card.ts', 'export interface CardProps { title: number }\n');
    assert.match(await again(), /title: \{ type: Number, required: true \}/);
    writeFile(project, 'src/_pad.scss', '$pad: 5px;\n');
    assert.match(await again(), /padding: 5px/);
    writeFile(project, 'src/Card.vue', '<template><b class="fresh">new</b></template>\n');
    assert.match(await again(), /class: "fresh"/);
  } finally {
    await session.close();
  }
});

test("a draft's own files hold no .vue file: its parts could lead outside the draft", async () => {
  const project = tempProject(['vue'], { 'work/src/Own.vue': '<template><p>x</p></template>\n' });
  const part = await bundler.draftPart({
    ...page(project, 'Own.vue'),
    entry: { name: 'entry.tsx', source: "import Own from './src/Own.vue';\nconsole.log(Own);\n" },
    own: join(project, 'work', 'src'),
    icons: null,
  });
  assert.match(part.errors[0]?.message ?? '', /No loader is configured for "\.vue" files/);
});
