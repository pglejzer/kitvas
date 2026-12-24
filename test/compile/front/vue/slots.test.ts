import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderOf, typesOf } from './shapes-in.ts';

/** The lines of the types file of `card` that say its slots. */
const slotsIn = (card: string, beside?: Record<string, string>): string[] =>
  typesOf(card, beside)
    .split('\n')
    .filter((line) => /slots: /.test(line))
    .map((line) => line.trim());

/** The names of the slots of `card`, in the order of the alphabet. */
const namesIn = (card: string, beside?: Record<string, string>): string[] | undefined =>
  folderOf(card, beside)
    .components.find(({ name }) => name === 'Card')
    ?.slots?.toSorted();

test('a slot that is given data says what each value is, as far as the file knows it', () => {
  assert.equal(
    typesOf(`<script setup>
defineProps({
  rows: Array,
  size: Number,
  title: String,
});
</script>
<template>
  <p v-for="(row, index) in rows" :key="row.id">
    <slot name="item" :row="row" :index="index">{{ row.name }}</slot>
  </p>
  <slot name="far-end" :size="size" :row-title="title" />
  <slot name="head" />
  <slot :size="size" />
</template>
`),
    `// The types of src/ui/Card.vue.
import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { SlotsType } from 'vue';

export default defineComponent({
  props: {
  rows: Array as PropType<{ id: unknown; name: unknown }[]>,
  size: Number,
  title: String,
},
  slots: Object as SlotsType<{ item(scope: { row: { id: unknown; name: unknown }; index: unknown }): unknown; 'far-end'(scope: { size: number; rowTitle: unknown }): unknown; default(scope: { size: number }): unknown }>,
});
`,
  );
});

test('a slot drawn in two places has the data of both, optional where one place lacks it', () => {
  assert.deepEqual(
    slotsIn(`<script>
export default {
  props: { seed: Object, isOpen: Boolean },
};
</script>
<template>
  <slot v-if="isOpen" name="item" :seed="seed" :at="1" />
  <slot v-else name="item" :seed="seed">{{ seed.name }}</slot>
</template>
`),
    [
      'slots: Object as SlotsType<{ item(scope: { seed: { name: unknown }; at?: unknown }): unknown }>,',
    ],
  );
});

test('a function handed to a slot can be called by who draws it', () => {
  assert.deepEqual(
    slotsIn(`<script setup>
import { ref } from 'vue';
const isOpen = ref(false);
function toggle() {
  isOpen.value = !isOpen.value;
}
const close = () => {
  isOpen.value = false;
};
</script>
<template>
  <slot name="trigger" :toggle="toggle" :close="close" :open="isOpen" />
</template>
`),
    [
      'slots: Object as SlotsType<{ trigger(scope: { toggle: (...args: unknown[]) => unknown; close: (...args: unknown[]) => unknown; open: unknown }): unknown }>,',
    ],
  );
});

test('spread data and a name nothing is written of say nothing, but that any slot may be drawn', () => {
  const template = (more: string): string => `<script setup>
defineProps({ seed: Object, at: Number, which: String });
</script>
<template>
  <slot name="wide" v-bind="seed" />
  <slot :name="which" :at="at" />
  ${more}
</template>
`;
  assert.deepEqual(slotsIn(template('')), []);
  assert.deepEqual(namesIn(template('')), ['*', 'wide']);
  assert.deepEqual(slotsIn(template('<slot name="item" :at="at" />')), [
    'slots: Object as SlotsType<{ item(scope: { at: number }): unknown; default(): unknown }>,',
  ]);
});

test('a name chosen between two is both, each with the data', () => {
  const card = `<script setup>
defineProps({ size: Number });
</script>
<template><slot :name="$slots.chip ? 'chip' : 'mark'" :size="size" /></template>
`;
  assert.deepEqual(slotsIn(card), [
    'slots: Object as SlotsType<{ chip(scope: { size: number }): unknown; mark(scope: { size: number }): unknown }>,',
  ]);
  assert.deepEqual(namesIn(card), ['chip', 'mark']);
});

test('a name written in part stands for every name of that form', () => {
  // Each name as a template writes it, with the form it has.
  const forms = [
    ['`cell-${at}`', 'cell-*'],
    ["'cell-' + at", 'cell-*'],
    ['`${at}-foot`', '*-foot'],
    ["`${wide ? 'head' : 'cell'}-${at}`", 'cell-*', 'head-*'],
  ];
  for (const [name, ...drawn] of forms) {
    const card = `<script setup>
defineProps({ at: Number, wide: Boolean });
</script>
<template><slot :name="${name}" :at="at" /></template>
`;
    assert.deepEqual(namesIn(card), drawn);
  }
  assert.deepEqual(
    slotsIn(`<script setup>
defineProps({ at: Number });
</script>
<template><slot :name="'cell-' + at" :at="at" /></template>
`),
    [
      'slots: Object as SlotsType<{ [name: `cell-${string}`]: (scope: { at: number }) => unknown }>,',
    ],
  );
});

const GRID = `<script setup>
defineProps({ rows: Array });
</script>
<template>
  <p v-for="row in rows" :key="row.id">
    <slot name="item" :row="row" />
    <slot :name="'cell-' + row.id" :id="row.id" />
  </p>
</template>
`;

/** A card that hands all its slots on to `Grid`, imported from `from`, beside one of its own. */
const handingOn = (from: string, slots: string): string => `<script setup>
import { useSlots } from 'vue';
import Grid from '${from}';
defineProps({ size: Number });
const held = useSlots();
</script>
<template>
  <Grid>
    <template v-for="(_, name) in ${slots}" :key="name" #[name]="scope">
      <slot :name="name" v-bind="scope ?? {}" />
    </template>
  </Grid>
  <slot name="foot" :size="size" />
</template>
`;

test('a component that hands its slots on to another has the slots of that one beside its own', () => {
  for (const slots of ['$slots', 'held']) {
    const card = handingOn('./Grid.vue', slots);
    const beside = { 'src/ui/Grid.vue': GRID };
    assert.deepEqual(namesIn(card, beside), ['cell-*', 'foot', 'item']);
    assert.deepEqual(slotsIn(card, beside), [
      'slots: Object as SlotsType<{ item(scope: { row: { id: unknown } }): unknown; [name: `cell-${string}`]: (scope: { id: unknown }) => unknown; foot(scope: { size: number }): unknown }>,',
    ]);
  }
});

test('slots handed on to a component that is not read may be any', () => {
  assert.deepEqual(namesIn(handingOn('acme-grid', '$slots')), ['*', 'foot']);
});

test('slots handed on as a prop are the members that are read of it, through every component it goes to', () => {
  const card = `<script setup>
import Menu from './Menu.vue';
</script>
<template><Menu :templates="$slots" /></template>
`;
  const beside = {
    'src/ui/Menu.vue': `<script setup>
import MenuRow from './MenuRow.vue';
defineProps({ templates: Object });
</script>
<template>
  <component :is="templates.start" v-if="templates.start" />
  <MenuRow :templates="templates" />
</template>
`,
    'src/ui/MenuRow.vue': `<script>
export default {
  name: 'MenuRow',
  props: { templates: Object, size: Number },
  computed: {
    hasMark() {
      return Boolean(this.templates['mark']);
    },
  },
};
</script>
<template>
  <component :is="templates.item" :size="size" />
  <MenuRow v-if="hasMark" :templates="templates" :size="size" />
</template>
`,
  };
  assert.deepEqual(namesIn(card, beside), ['item', 'mark', 'start']);
  assert.deepEqual(slotsIn(card, beside), [
    'slots: Object as SlotsType<{ item(scope: { size: number }): unknown }>,',
  ]);
});

test('a component drawn by a function written by hand says no slots', () => {
  assert.equal(namesIn('<script>\nexport default { render: () => null };\n</script>\n'), undefined);
});

test('a typed setup says the slots of its template, unless it declares its own', () => {
  const card = (more: string): string => `<script setup lang="ts">
defineProps<{ seed: { name: string } }>();
${more}
</script>
<template><slot name="item" :seed="seed">{{ seed.name }}</slot></template>
`;
  assert.deepEqual(slotsIn(card('')), [
    '$slots: { item(scope: { seed: { name: unknown } }): unknown };',
  ]);
  assert.deepEqual(slotsIn(card('defineSlots<{ item(scope: { seed: string }): unknown }>();')), [
    '$slots: { item(scope: { seed: string }): unknown };',
  ]);
});
