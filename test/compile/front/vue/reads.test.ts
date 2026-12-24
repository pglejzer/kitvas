import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as compiler from 'vue/compiler-sfc';
import { readVueFolder } from '../../../../src/compile/index.ts';

/** The types file of `src/ui/Card.vue`, in a project at `/work/app` that also holds `beside`. */
function typesOf(card: string, beside: Record<string, string> = {}): string {
  const files: Record<string, string> = { ...beside, 'src/ui/Card.vue': card };
  const { types, skipped } = readVueFolder({
    compiler,
    project: '/work/app',
    kitFolder: '.kitvas/kits/acme',
    paths: ['src/ui/Card.vue'],
    read: (path) => files[path],
    aliased: (name) => (name.startsWith('@/') ? [`/work/app/src/${name.slice(2)}`] : []),
  });
  assert.deepEqual(skipped, []);
  return types.find(({ path }) => path === 'generated/vue/src/ui/Card.vue.ts')?.text ?? '';
}

/** The line of each prop of `card` that holds an object or a list, as the types file writes it. */
const shapesIn = (card: string): string[] =>
  typesOf(card)
    .split('\n')
    .filter((line) => /\b(?:Object|Array)\b/.test(line))
    .map((line) => line.trim());

const propsRead = (props: string, template: string): string[] =>
  shapesIn(`<script setup>
defineProps({
  ${props}
});
</script>
<template>${template}</template>
`);

test('an object and a list take the shape the template reads off them', () => {
  assert.equal(
    typesOf(`<script setup>
const props = defineProps({
  seed: { type: Object, required: true },
  rows: { type: Array, default: () => [] },
});
</script>
<template>
  <h3>{{ seed.name }}</h3> <BaseBadge v-if="seed.packets === 0" /> <p v-if="seed.note">{{ seed.note }}</p>
  <li v-for="row in rows" :key="row.id">{{ row.title }} <b v-for="tag in row.tags">{{ tag }}</b></li>
</template>
`),
    `// The types of src/ui/Card.vue.
import { defineComponent } from 'vue';
import type { PropType } from 'vue';

export default defineComponent({
  props: {
  seed: { type: Object as PropType<{ name: unknown; packets: number; note?: unknown }>, required: true },
  rows: { type: Array as PropType<{ id: unknown; title: unknown; tags: unknown[] }[]> },
},
});
`,
  );
});

test('objects and lists stand in each other as deep as they are read', () => {
  assert.deepEqual(
    propsRead(
      "seed: Object,\n  rows: Array,\n  'far-side': Object,",
      `<p>{{ seed.maker.name }} {{ seed.maker.home.city }} {{ farSide['the-end'] }}</p>
<ul v-for="({ id, size: { wide } }, at) in rows" :key="id">{{ wide }}</ul>
<ul v-for="row in rows"><li v-for="cell in row.cells">{{ cell.text }}</li></ul>`,
    ),
    [
      'seed: Object as PropType<{ maker: { name: unknown; home: { city: unknown } } }>,',
      'rows: Array as PropType<{ id: unknown; size: { wide: unknown }; cells: { text: unknown }[] }[]>,',
      "'far-side': Object as PropType<{ 'the-end': unknown }>,",
    ],
  );
});

test('what a use may lack is optional: what stands before `?.` or is tested first', () => {
  assert.deepEqual(
    propsRead(
      'seed: Object,',
      `<p :title="seed.note ?? '-'" :hidden="!seed.shown">{{ seed.maker?.name }}</p>
<i v-if="seed.on && seed.at" />`,
    ),
    [
      'seed: Object as PropType<{ note?: unknown; shown?: unknown; maker?: { name: unknown }; on?: unknown; at?: unknown }>,',
    ],
  );
});

test('a loop over an object reads a record, a call reads a function, and two readings say nothing', () => {
  assert.deepEqual(
    propsRead(
      'map: Object,\n  columns: Array,\n  rows: Array,\n  seed: Object,',
      `<p v-for="(value, key) in map" :key="key">{{ value.label }}</p>
<p v-for="row in rows"><b v-for="column in columns">{{ column.format(row[column.key]) }}</b></p>
<p>{{ seed.run() }} {{ seed.run * 2 }}</p>`,
    ),
    [
      'map: Object as PropType<Record<string, { label: unknown }>>,',
      'columns: Array as PropType<{ format: (...args: never[]) => unknown; key: unknown }[]>,',
      'rows: Array,',
      'seed: Object as PropType<{ run: unknown }>,',
    ],
  );
});

test('a prop nothing is read off stays as it is written', () => {
  const props = 'seed: Object,\n  rows: { type: Array, required: true },\n  size: [Object, Array],';
  const template = `<p :data-many="rows.length > 1" :title="size.name">{{ seed }}</p>
<i v-for="row in rows">{{ row }}</i>`;
  assert.deepEqual(propsRead(props, template), [
    'seed: Object,',
    'rows: { type: Array, required: true },',
    'size: [Object, Array],',
  ]);
});

test('the script of a setup is read, through a name it gives a prop or its item', () => {
  const shapes = shapesIn(`<script setup>
const props = defineProps({
  seed: Object,
  rows: Array,
});
const { code } = props.seed;
const first = props.seed;
const many = props.rows.sort((a, b) => a.at - b.at).length;
const isShut = props.rows.some(({ open }) => !open);
for (const row of props.rows) console.log(row.label);
function price() {
  return first.cost.toFixed(2);
}
</script>
<template><p>{{ first.place }} {{ props.seed.name.trim() }}</p></template>
`);
  assert.deepEqual(shapes, [
    'seed: Object as PropType<{ code: unknown; cost: number; place: unknown; name: unknown }>,',
    'rows: Array as PropType<{ at: number; open?: unknown; label: unknown }[]>,',
  ]);
});

test('a component of options reads its props off `this`', () => {
  const shapes = shapesIn(`<script>
import { defineComponent } from 'vue';
export default defineComponent({
  props: {
    seed: Object,
    rows: { required: true, type: Array, default: () => [] },
  },
  computed: {
    label() {
      return this.seed.label.toUpperCase();
    },
    titles() {
      const { code } = this.seed;
      return code + this.rows.map((row) => row.title);
    },
  },
});
</script>
<template><p>{{ label }} {{ seed.name }}</p></template>
`);
  assert.deepEqual(shapes, [
    'seed: Object as PropType<{ label: unknown; code: unknown; name: unknown }>,',
    'rows: { required: true, type: Array as PropType<{ title: unknown }[]> },',
  ]);
});

test('a destructured prop is read by its local name, until another name hides it', () => {
  const shapes = shapesIn(`<script setup>
const { seed, rows: lines = [], spot } = defineProps({
  seed: Object,
  rows: Array,
  spot: Object,
});
const go = (seed) => seed.other;
lines.forEach((line) => go(line.text));
const code = () => seed.code;
</script>
<template>
  <p>{{ seed.name }}</p>
  <p v-for="spot in lines">{{ spot.title }}</p>
</template>
`);
  assert.deepEqual(shapes, [
    'seed: Object as PropType<{ code: unknown; name: unknown }>,',
    'rows: Array as PropType<{ text: unknown; title: unknown }[]>,',
    'spot: Object,',
  ]);
});

test('a validator that asks a list of another file gives its prop the values and no import', () => {
  const text = typesOf(
    `<script setup>
import { SIZES, TONES as LOOKS } from '@/constants.js';
import { KINDS } from './kinds';
import { TORN } from './torn';
import { FAR } from 'far-lists';
defineProps({
  size: { type: String, validator: (value) => SIZES.includes(value) },
  look: { type: String, validator: (value) => value in LOOKS },
  kind: { type: String, validator: (value) => KINDS.includes(value) },
  torn: { type: String, validator: (value) => TORN.includes(value) },
  far: { type: String, validator: (value) => FAR.includes(value) },
});
</script>
`,
    {
      'src/constants.js':
        "export const SIZES = ['sm', 'md'];\nexport const TONES = { calm: 1, loud: 2 };\n",
      'src/ui/kinds/index.ts': "export const KINDS = ['flat', 'raised'] as const;\n",
      'src/ui/torn.js': 'export const = 1;\n',
    },
  );
  assert.equal(
    text,
    `// The types of src/ui/Card.vue.
import { defineComponent } from 'vue';
import type { PropType } from 'vue';

export default defineComponent({
  props: {
  size: { type: String as PropType<'sm' | 'md'> },
  look: { type: String as PropType<'calm' | 'loud'> },
  kind: { type: String as PropType<'flat' | 'raised'> },
  torn: { type: String },
  far: { type: String },
},
});
`,
  );
});
