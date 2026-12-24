import assert from 'node:assert/strict';
import { test } from 'node:test';
import { typesOf } from './shapes-in.ts';

/** The lines of the types file of `card` that say its slots. */
const slotsIn = (card: string): string[] =>
  typesOf(card)
    .split('\n')
    .filter((line) => /slots: /.test(line))
    .map((line) => line.trim());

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

test('spread data and a name that is worked out say nothing, but that any slot may be drawn', () => {
  const template = (more: string): string => `<script setup>
defineProps({ seed: Object, at: Number });
</script>
<template>
  <slot name="wide" v-bind="seed" />
  <slot :name="\`cell-\${at}\`" :at="at" />
  ${more}
</template>
`;
  assert.deepEqual(slotsIn(template('')), []);
  assert.deepEqual(slotsIn(template('<slot name="item" :at="at" />')), [
    'slots: Object as SlotsType<{ item(scope: { at: number }): unknown; default(): unknown }>,',
  ]);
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
