import assert from 'node:assert/strict';
import { test } from 'node:test';
import { typesOf } from './shapes-in.ts';

/** The lines of the types file of `card` that say its events. */
const eventsIn = (...given: Parameters<typeof typesOf>): string[] =>
  typesOf(...given)
    .split('\n')
    .filter((line) => /^\s*emits: /.test(line))
    .map((line) => line.trim());

test('an event of a setup says what each place hands over, by the names of the code', () => {
  assert.deepEqual(
    eventsIn(`<script setup>
import { computed, ref } from 'vue';
const props = defineProps({ seed: Object, rows: Array });
const emit = defineEmits(['returned', 'pick', 'dismiss', 'borrow', 'join', 'idle']);
const member = ref('');
const packets = computed(() => props.rows.filter((row) => row.on));
function borrow() {
  emit('borrow', { member: member.value, seeds: packets.value, close });
  if (member.value) emit('join', member.value);
}
const close = () => setTimeout(() => emit('dismiss'), 100);
</script>
<template>
  <button @click="emit('returned', seed.id)">{{ seed.label.name }}</button>
  <button @click="emit('pick', seed.label, $event)" @blur="borrow" />
</template>
`),
    [
      'emits: {} as { returned: (id: unknown) => void; pick: (label: { name: unknown }, event: unknown) => void; dismiss: () => void; borrow: (value: { member: unknown; seeds: { on: unknown }[]; close: (...args: unknown[]) => unknown }) => void; join: (member: unknown) => void; idle: null },',
    ],
  );
});

test('an event of a component of options is found on `this` and in the template', () => {
  assert.deepEqual(
    eventsIn(`<script>
export default {
  props: { value: Number },
  emits: ['change', 'year-change', 'item-click'],
  methods: {
    pick(event) {
      this.$emit('change', { originalEvent: event, value: this.value });
      this.$emit('year-change', { month: this.month, year: this.year });
    },
  },
};
</script>
<template><button @click="$emit('item-click', $event)" @blur="pick" /></template>
`),
    [
      "emits: {} as { change: (value: { originalEvent: unknown; value: number }) => void; 'year-change': (value: { month: unknown; year: unknown }) => void; 'item-click': (event: unknown) => void },",
    ],
  );
});

test('the `emit` of the option `setup` is followed, and two values of one call have two names', () => {
  const card = (parameter: string, emit: string): string => `<script>
export default {
  props: { rows: Array },
  emits: ['pick', 'mark'],
  setup(props, ${parameter}) {
    const pick = (row) => ${emit}('pick', row.id, row.near.id);
    props.rows.forEach(pick);
    return { mark: (row) => ${emit}('mark', row.class) };
  },
};
</script>
`;
  const said = [
    'emits: {} as { pick: (id: unknown, id2: unknown) => void; mark: (value: unknown) => void },',
  ];
  assert.deepEqual(eventsIn(card('{ emit }', 'emit')), said);
  assert.deepEqual(eventsIn(card('context', 'context.emit')), said);
});

test('a composable that is handed `emit` sends the events of the component', () => {
  assert.deepEqual(
    eventsIn(
      `<script setup>
import { usePick } from '../composables/pick';
const emit = defineEmits(['pick']);
const pick = usePick(emit);
</script>
`,
      {
        'src/composables/pick.js':
          "export const usePick = (send) => (row) => send('pick', row.id);\n",
      },
    ),
    ['emits: {} as { pick: (id: unknown) => void },'],
  );
});

test('of several places the shapes join, and what one of them lacks is optional', () => {
  assert.deepEqual(
    eventsIn(`<script setup>
const props = defineProps({ seed: Object });
const emit = defineEmits(['move', 'save']);
const go = () => emit('move', props.seed.at * 2);
</script>
<template>
  <b @click="emit('move', seed.at)" @blur="emit('move', seed.at, seed.note)" />
  <b @click="emit('save', { id: seed.id })" @blur="emit('save', { id: seed.id, at: seed.at })" />
</template>
`),
    [
      'emits: {} as { move: (at: number, note?: unknown) => void; save: (value: { id: unknown; at?: number }) => void },',
    ],
  );
});

test('events that say their values, and those whose values the file does not write out, stay', () => {
  const card = (emits: string, sent: string): string => `<script setup>
const emit = defineEmits(${emits});
const go = (name, ...rest) => ${sent};
</script>
`;
  const own = "{ pick: (id) => typeof id === 'number', close: null }";
  assert.deepEqual(eventsIn(card(own, "emit('pick', name.id)")), [`emits: ${own},`]);
  assert.deepEqual(eventsIn(card("['pick']", "emit('pick', ...rest)")), ["emits: ['pick'],"]);
  assert.deepEqual(eventsIn(card("['pick']", 'emit(name, rest)')), ["emits: ['pick'],"]);
  assert.deepEqual(eventsIn(card("['pick', name]", "emit('pick', name)")), [
    "emits: ['pick', name],",
  ]);
});

test('the event of a model is left to the type of its prop', () => {
  const card = (emits: string): string => `<script setup>
defineProps({ modelValue: String });
const emit = defineEmits(${emits});
</script>
<template>
  <input @input="emit('update:modelValue', $event.target.value)" @blur="emit('clear')" />
</template>
`;
  assert.deepEqual(eventsIn(card("['update:modelValue', 'clear']")), [
    'emits: {} as { clear: () => void },',
  ]);
  assert.deepEqual(eventsIn(card("['update:modelValue']")), ['emits: {},']);
});

test('a typed setup whose events are a list says them beside its props', () => {
  const card = `<script setup lang="ts">
const props = defineProps<{ seed: { id: string } }>();
const emit = defineEmits(['pick']);
const pick = (): void => emit('pick', props.seed.id as string);
</script>
`;
  assert.deepEqual(eventsIn(card), ['emits: {} as { pick: (id: unknown) => void },']);
  assert.match(typesOf(card), /\$props: \(\{ seed: \{ id: string \} \}\) & \(/);
});
