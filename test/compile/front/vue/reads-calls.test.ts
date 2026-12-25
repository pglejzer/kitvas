import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shapesIn, typesOf } from './shapes-in.ts';

test('what the option `setup` returns is what the template sees, a ref by its value', () => {
  const shapes = shapesIn(`<script>
import { computed } from 'vue';
export default {
  props: {
    rows: Array,
    seed: Object,
  },
  setup(props, { emit }) {
    const shown = computed(() => props.rows.filter((row) => row.on));
    const weigh = (row) => row.grams.toFixed(1);
    return { shown, weigh };
  },
};
</script>
<template><p v-for="row in shown">{{ row.title }} {{ weigh(row) }} {{ seed.name }}</p></template>
`);
  assert.deepEqual(shapes, [
    'rows: Array as PropType<{ on: unknown; title: unknown; grams: number }[]>,',
    'seed: Object as PropType<{ name: unknown }>,',
  ]);
});

test('a `setup` that returns the function that draws is read, and gives the template nothing', () => {
  const shapes = shapesIn(`<script>
import { defineComponent, h } from 'vue';
export default defineComponent({
  props: {
    seed: Object,
  },
  setup: (props) => () => h('p', props.seed.name),
});
</script>
`);
  assert.deepEqual(shapes, ['seed: Object as PropType<{ name: unknown }>,']);
});

test('a composable gives back what it makes of a function, a ref or an object it is handed', () => {
  const shapes = shapesIn(
    `<script setup>
import { toRef } from 'vue';
import { usePaging, useWeights } from '../composables/lists';
const props = defineProps({
  rows: Array,
  lines: Array,
  seed: Object,
});
const { visible } = usePaging(() => props.rows);
const paging = usePaging(toRef(props, 'lines'));
const { heavy, pick } = useWeights(() => props.seed.parts, { least: 5 });
</script>
<template>
  <p v-for="row in visible">{{ row.title }}</p>
  <p v-for="line in paging.visible.value">{{ line.label }}</p>
  <p v-for="part in heavy">{{ part.name }} {{ pick(part) }}</p>
</template>
`,
    {
      'src/composables/lists.js': `import { computed, ref, toValue } from 'vue';
export function usePaging(rows) {
  const page = ref(1);
  const visible = computed(() => toValue(rows).slice(page.value - 1));
  return { page, visible };
}
export const useWeights = (rows, options) => {
  const heavy = computed(() => rows().filter((row) => row.grams > options.least));
  return {
    ...options,
    heavy,
    pick(row) {
      return row.code;
    },
  };
};
`,
    },
  );
  assert.deepEqual(shapes, [
    'rows: Array as PropType<{ title: unknown }[]>,',
    'lines: Array as PropType<{ label: unknown }[]>,',
    'seed: Object as PropType<{ parts: { grams: number; name: unknown; code: unknown }[] }>,',
  ]);
});

test('a ref made of a prop holds what the prop does', () => {
  const shapes = shapesIn(`<script setup>
import { computed, toRef, toRefs } from 'vue';
const props = defineProps({
  rows: Array,
  seed: Object,
  spot: Object,
});
const { rows: lines } = toRefs(props);
const first = computed(() => lines.value[0]);
const maker = toRef(() => props.seed.maker);
const place = toRef(props, 'spot');
console.log(place.value.city);
</script>
<template><p>{{ first.title }} {{ maker.name }}</p></template>
`);
  assert.deepEqual(shapes, [
    'rows: Array as PropType<{ title: unknown }[]>,',
    'seed: Object as PropType<{ maker: { name: unknown } }>,',
    'spot: Object as PropType<{ city: unknown }>,',
  ]);
});

test('of several branches the first that stands for something of a prop is followed', () => {
  const shapes = shapesIn(`<script setup>
import { computed } from 'vue';
const props = defineProps({
  rows: Array,
  seed: Object,
  spare: Object,
  isOpen: Boolean,
});
const some = computed(() => props.rows ?? []);
const made = computed(() => (props.isOpen ? props.seed : props.spare));
const lines = computed(() => {
  if (!props.isOpen) return null;
  if (props.rows.length === 1) return props.rows;
  return props.rows.filter((row) => row.on);
});
</script>
<template>
  <p v-for="row in some">{{ row.title }}</p>
  <p v-for="row in lines">{{ row.label }} {{ made.name }}</p>
</template>
`);
  assert.deepEqual(shapes, [
    'rows: Array as PropType<{ on: unknown; title: unknown; label: unknown }[]>,',
    'seed: Object as PropType<{ name: unknown }>,',
    'spare: Object,',
  ]);
});

test('the options of a mixin and of the component one extends are its own', () => {
  const shapes = shapesIn(
    `<script>
import pageable from '@/mixins/pageable';
import { titled } from '../mixins/titled.js';
const Base = {
  computed: {
    first() {
      return this.rows[0];
    },
  },
};
export default {
  extends: Base,
  mixins: [pageable, titled],
  props: {
    rows: Array,
    seed: Object,
  },
  computed: {
    sorted() {
      return [...this.rows].sort((a, b) => a.at - b.at);
    },
  },
};
</script>
<template>
  <p v-for="row in visible">{{ row.label }} {{ weigh(row) }}</p>
  <p>{{ first.code }} {{ title.text }}</p>
</template>
`,
    {
      'src/mixins/pageable.js': `export default {
  props: { size: Number },
  computed: {
    visible() {
      return this.sorted.slice(0, this.size);
    },
  },
  methods: {
    weigh(row) {
      return row.grams.toFixed(1);
    },
  },
};
`,
      'src/mixins/titled.js': `import { computed } from 'vue';
export const titled = {
  setup(props) {
    return { title: computed(() => props.seed.title) };
  },
};
`,
    },
  );
  assert.deepEqual(shapes, [
    'rows: Array as PropType<{ at: number; label: unknown; grams: number; code: unknown }[]>,',
    'seed: Object as PropType<{ title: { text: unknown } }>,',
  ]);
});

test('a name is found through the files that hand it on, and by a default export', () => {
  const text = typesOf(
    `<script setup>
import { formatWeight, formatDay, WEEK } from '../format';
import cityOf from '../format/city';
defineProps({
  seed: Object,
  day: { type: String, validator: (value) => WEEK.includes(value) },
});
</script>
<template>
  <p>{{ formatWeight(seed.grams) }} {{ formatDay(seed.at) }} {{ cityOf(seed.place) }}</p>
</template>
`,
    {
      'src/format/index.js': `export * from './weights';
export { default as formatDay, DAYS as WEEK } from './days';
`,
      'src/format/weights.js': 'export const formatWeight = (grams) => grams.toFixed(1);\n',
      'src/format/days.js': `export const DAYS = ['mon', 'tue'];
export default function (at) {
  return new Date(at);
}
`,
      'src/format/city.js': 'const cityOf = (place) => place.city;\nexport default cityOf;\n',
    },
  );
  assert.deepEqual(
    text
      .split('\n')
      .filter((line) => line.includes('PropType<'))
      .map((line) => line.trim()),
    [
      'seed: Object as PropType<{ grams: number; at: string | number | Date; place: { city: unknown } }>,',
      "day: { type: String as PropType<'mon' | 'tue'> },",
    ],
  );
});

test('a composable that calls itself and files that hand on each other come to an end', () => {
  const shapes = shapesIn(
    `<script setup>
import { head, lost, useDeep } from '../loops/one';
const props = defineProps({
  tree: Object,
  seed: Object,
});
const { node } = useDeep(props.tree);
</script>
<template><p>{{ node.label }} {{ head(seed) }} {{ lost(seed.far) }}</p></template>
`,
    {
      'src/loops/one.js': `import { tail } from './two';
export * from './two';
export const head = (node) => tail(node.next);
export function useDeep(node) {
  const inner = useDeep(node.next);
  return { node, inner };
}
`,
      'src/loops/two.js': `import { head } from './one';
export * from './one';
export const tail = (node) => head(node.last);
`,
    },
  );
  assert.deepEqual(shapes, [
    'tree: Object as PropType<{ next: unknown; label: unknown }>,',
    'seed: Object as PropType<{ next: { last: unknown }; far: unknown }>,',
  ]);
});
