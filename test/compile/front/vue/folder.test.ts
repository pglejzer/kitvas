import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as compiler from 'vue/compiler-sfc';
import { readVueFolder } from '../../../../src/compile/index.ts';

const KIT = '.kitvas/kits/acme';

/**
 * Reads `files` as a project at `/work/app`; those under `src/ui/` are the folder. `components`: the
 * file its build gives a name.
 */
function read(files: Record<string, string>, components: Record<string, string> = {}) {
  const named = Object.entries(components).map(
    ([name, path]) => [name, { from: `/work/app/${path}`, exported: 'default' }] as const,
  );
  return readVueFolder({
    compiler,
    project: '/work/app',
    kitFolder: KIT,
    paths: Object.keys(files).filter((path) => path.startsWith('src/ui/')),
    read: (path) => files[path],
    aliased: (name) => (name.startsWith('@/') ? [`/work/app/src/${name.slice(2)}`] : []),
    names: { values: new Map(), components: new Map(named) },
  });
}

const typesOf = ({ types }: ReturnType<typeof read>, path: string): string =>
  types.find((file) => file.path === `generated/vue/${path}.ts`)?.text ?? '';

test('a typed setup becomes a constructor with its props, models, slots and events, and only what they reach', () => {
  const folder = read({
    'src/ui/form/Field.vue': `<script setup lang="ts" generic="T extends string">
import { computed } from 'vue';
import { SIZES, type Size, useField } from '../sizes';
import type { Row } from '@/types';

/** How it looks. */
export interface Props {
  /** The text above the field. */
  label: string;
  size?: Size;
  row?: Row<T>;
}

type Unused = { no: Size };

/** A field with its label. It is one line high. */
const props = withDefaults(defineProps<Props>(), { size: 'sm' });
const emit = defineEmits<{ clear: []; pick: [value: T] }>();
/** The text in it. */
const text = defineModel<string>();
const open = defineModel<boolean>('open', { required: true });
defineSlots<{ default(scope: { text: string }): unknown }>();
const long = computed(() => useField(SIZES, props.label));
</script>

<template><input v-model="text" :data-long="long as boolean" @input="emit('clear')" /></template>
`,
  });
  assert.deepEqual(folder.skipped, []);
  assert.deepEqual(folder.components, [
    {
      path: 'src/ui/form/Field.vue',
      name: 'Field',
      asks: [],
      words: { description: 'A field with its label.', props: { modelValue: 'The text in it.' } },
      slots: [],
    },
  ]);
  assert.equal(
    typesOf(folder, 'src/ui/form/Field.vue'),
    `// The types of src/ui/form/Field.vue.
import type { EmitFn } from 'vue';
import type { Size } from '../../../../../../../../src/ui/sizes';
import type { Row } from '@/types';

type T = string;

/** How it looks. */
export interface Props {
  /** The text above the field. */
  label: string;
  size?: Size;
  row?: Row<T>;
}

type KitvasDefaulted<P, K> = P extends unknown
  ? Omit<P, K & keyof P> & Partial<Pick<P, K & keyof P>>
  : never;

type KitvasEmit<E> = E extends (...args: never) => unknown ? E : EmitFn<E>;

declare const kitvasComponent: {
  new (): {
    $props: (KitvasDefaulted<Props, 'size'>) & ({
      modelValue?: string;
      'onUpdate:modelValue'?: (value: string) => void;
      open: boolean;
      'onUpdate:open'?: (value: boolean) => void;
    });
    $slots: { default(scope: { text: string }): unknown };
    $emit: KitvasEmit<{ clear: []; pick: [value: T] }>;
  };
};
export default kitvasComponent;
`,
  );
});

test('runtime declarations are copied into `defineComponent`, without the code that runs', () => {
  const folder = read({
    'src/ui/Plate.vue': `<script setup lang="ts">
import type { PropType } from 'vue';
import { clamp } from './clamp';

const TONES = ['calm', 'loud'] as const;
type Tone = (typeof TONES)[number];

defineOptions({ name: 'TonePlate', inheritAttrs: false });
/** A plate in one of two tones. */
const props = defineProps({
  /** Its tone. */
  tone: { type: String as PropType<Tone>, default: 'calm' },
  /** How far along it is. */
  at: {
    type: Number,
    validator: (value: number) => clamp(value) === value,
    required: true,
  },
  /** What it holds. */
  'row-data': { type: Object, default: () => ({}) },
});
defineEmits(['close']);
</script>

<template><b :data-tone="props.tone"><slot /></b></template>
`,
  });
  assert.deepEqual(folder.components[0]?.words, {
    description: 'A plate in one of two tones.',
    props: { tone: 'Its tone.', at: 'How far along it is.', rowData: 'What it holds.' },
  });
  assert.equal(
    typesOf(folder, 'src/ui/Plate.vue'),
    `// The types of src/ui/Plate.vue.
import { defineComponent } from 'vue';
import type { PropType } from 'vue';

const TONES = ['calm', 'loud'] as const;

type Tone = (typeof TONES)[number];

export default defineComponent({
  name: 'TonePlate',
  props: {
  /** Its tone. */
  tone: { type: String as PropType<Tone>, default: 'calm' },
  /** How far along it is. */
  at: {
    type: Number,
    required: true,
  },
  /** What it holds. */
  'row-data': { type: Object },
},
  emits: ['close'],
});
`,
  );
});

test('a validator that asks a list of the file gives its prop the values as its type', () => {
  const folder = read({
    'src/ui/Lamp.vue': `<script setup lang="ts">
const TONES = ['neutral', 'info', 'danger'];
const SIZES = ['sm', 'md'] as const;
const MARKS = { star: '*', 'two-dots': ':' };

defineProps({
  tone: { type: String, default: 'info', validator: (value) => TONES.includes(value) },
  size: {
    type: String,
    validator: function (value) {
      return SIZES.indexOf(value) !== -1;
    },
    required: true,
  },
  gap: {
    type: Number,
    validator(value) {
      return [0, 4, -4].indexOf(value) > -1;
    },
  },
  level: { type: [String, Number], validator: (value) => ['', "it's", 2].indexOf(value) >= 0 },
  mark: { type: String, validator: (value) => Object.keys(MARKS).includes(value) },
  end: { validator: (value) => value in MARKS, type: String },
});
</script>
`,
    'src/ui/Card.vue': `<script lang="ts">
import { defineComponent, type PropType } from 'vue';
const KINDS = ['flat', 'raised'];
export default defineComponent({
  props: {
    kind: { type: String, validator: (value) => KINDS.includes(value) },
    held: { type: String as PropType<'own'>, validator: (value) => KINDS.includes(value) },
  },
});
</script>
`,
  });
  assert.equal(
    typesOf(folder, 'src/ui/Lamp.vue'),
    `// The types of src/ui/Lamp.vue.
import { defineComponent } from 'vue';
import type { PropType } from 'vue';

export default defineComponent({
  props: {
  tone: { type: String as PropType<'neutral' | 'info' | 'danger'>, default: 'info' },
  size: {
    type: String as PropType<'sm' | 'md'>,
    required: true,
  },
  gap: {
    type: Number as PropType<0 | 4 | -4>,
  },
  level: { type: [String, Number] as PropType<'' | 'it\\'s' | 2> },
  mark: { type: String as PropType<'star' | 'two-dots'> },
  end: { type: String as PropType<'star' | 'two-dots'> },
},
});
`,
  );
  assert.equal(
    typesOf(folder, 'src/ui/Card.vue'),
    `// The types of src/ui/Card.vue.
import { defineComponent, type PropType } from 'vue';

export default defineComponent({
  props: {
    kind: { type: String as PropType<'flat' | 'raised'> },
    held: { type: String as PropType<'own'> },
  },
});
`,
  );
});

test('a validator that asks no list is cut and leaves the type and its constant', () => {
  const folder = read({
    'src/ui/Count.vue': `<script setup>
const LOWEST = 0;
defineProps({ count: { type: Number, validator: (value) => value > LOWEST } });
</script>
`,
  });
  assert.equal(
    typesOf(folder, 'src/ui/Count.vue'),
    `// The types of src/ui/Count.vue.
import { defineComponent } from 'vue';

export default defineComponent({
  props: { count: { type: Number } },
});
`,
  );
});

test('a component of options in JavaScript keeps what it declares and the file it extends, and asks for what nothing registers', () => {
  const folder = read({
    'src/ui/Bar.vue': `<script>
import BaseBar from '../base/BaseBar.vue';
import Icon from './Icon.vue';
import { move } from './move.js';

/**
 * A bar that fills.
 * @author nobody
 */
export default {
  name: 'Bar',
  extends: BaseBar,
  components: { Icon, 'x-mark': Icon },
  emits: ['full'],
  data: () => ({ at: 0 }),
  methods: { go() { move(this.at); } },
};
</script>

<template><Icon /><x-mark /><Bar /><router-link to="/" /><LostThing /><LostThing /></template>
`,
    'src/ui/Icon.vue': '<template><i /></template>\n',
    'src/base/BaseBar.vue': `<script>
export default { props: { value: { type: Number, required: true } } };
</script>
`,
  });
  assert.deepEqual(
    folder.components.map(({ name, asks }) => [name, asks]),
    [
      ['Bar', ['RouterLink', 'LostThing']],
      ['Icon', []],
    ],
  );
  assert.equal(folder.components[0]?.words.description, 'A bar that fills.');
  assert.deepEqual(folder.types.map((file) => file.path).sort(), [
    'generated/vue/src/base/BaseBar.vue.ts',
    'generated/vue/src/ui/Bar.vue.ts',
    'generated/vue/src/ui/Icon.vue.ts',
  ]);
  assert.equal(
    typesOf(folder, 'src/ui/Bar.vue'),
    `// The types of src/ui/Bar.vue.
import { defineComponent } from 'vue';
import BaseBar from '../base/BaseBar.vue';

export default defineComponent({
  name: 'Bar',
  extends: BaseBar,
  emits: ['full'],
});
`,
  );
  assert.match(
    typesOf(folder, 'src/base/BaseBar.vue'),
    /props: \{ value: \{ type: Number, required: true \} \}/,
  );
  assert.match(typesOf(folder, 'src/ui/Icon.vue'), /export default defineComponent\(\{\}\);/);
});

test('the names of a setup are given to its template, a member of one too', () => {
  const folder = read({
    'src/ui/Menu.vue': `<script setup>
import * as Parts from './parts';
import MenuRow from './MenuRow.vue';
const localMark = MenuRow;
</script>

<template><Parts.Item /><menu-row /><LocalMark /><Far.Item /></template>
`,
  });
  assert.deepEqual(folder.components[0]?.asks, ['FarItem']);
});

test('another component file is reached by its types file, by an alias too, and offers its types', () => {
  const folder = read({
    'src/ui/Stack.vue': `<script setup lang="ts">
import Card, { type CardProps } from '@/ui/Card.vue';
defineProps<{ cards: CardProps[]; more?: InstanceType<typeof Card>['$props']; at?: import('./at').At }>();
</script>
`,
    'src/ui/Card.vue': `<script lang="ts">
export type CardProps = { title: string };
export type { Tone } from './tones';
export enum Side { Left, Right }
export const run = () => 1;
</script>
<script setup lang="ts">
defineProps<CardProps>();
</script>
`,
  });
  const stack = typesOf(folder, 'src/ui/Stack.vue');
  assert.match(stack, /^import type Card from '\.\/Card\.vue';$/m);
  assert.match(stack, /^import type \{ CardProps \} from '\.\/Card\.vue';$/m);
  assert.match(stack, /import\('(?:\.\.\/){7}src\/ui\/at'\)\.At/);
  const card = typesOf(folder, 'src/ui/Card.vue');
  assert.match(card, /^export type CardProps = \{ title: string \};$/m);
  assert.match(card, /^export type \{ Tone \} from '(?:\.\.\/){7}src\/ui\/tones';$/m);
  assert.match(card, /^export enum Side/m);
  assert.doesNotMatch(card, /run/);
});

test('typed events beside runtime props and a model with no type take each from its own declaration', () => {
  const folder = read({
    'src/ui/Knob.vue': `<script setup lang="ts">
defineProps({ step: Number });
defineEmits<{ (event: 'turn', by: number): void }>();
const on = defineModel('on', { type: Boolean, get: (value) => !value });
</script>
`,
  });
  const text = typesOf(folder, 'src/ui/Knob.vue');
  assert.match(
    text,
    /const kitvasDeclared = defineComponent\(\{\n {2}props: \{ step: Number \},\n\}\);/,
  );
  assert.match(
    text,
    /const kitvasModels = defineComponent\(\{\n {2}props: \{ on: \{ type: Boolean \} \},\n\}\);/,
  );
  assert.match(
    text,
    /\$props: \(InstanceType<typeof kitvasDeclared>\['\$props'\]\) & \(InstanceType<typeof kitvasModels>\['\$props'\]\);/,
  );
  assert.match(text, /\$emit: KitvasEmit<\{ \(event: 'turn', by: number\): void \}>;/);
});

test('each file has a name of its own: the nearest keeps it, another takes the names of its folders', () => {
  const paths = [
    'src/ui/404.vue',
    'src/ui/a/forms/row.vue',
    'src/ui/App.vue',
    'src/ui/button/index.vue',
    'src/ui/forms/Row.vue',
    'src/ui/my-tile.vue',
    'src/ui/Row.vue',
  ];
  const folder = read(
    Object.fromEntries(paths.map((path) => [path, '<template><p /></template>'])),
  );
  assert.deepEqual(
    folder.components.map(({ path, name }) => [path, name]),
    [
      ['src/ui/404.vue', 'Ui404'],
      ['src/ui/a/forms/row.vue', 'AFormsRow'],
      // `components/app.ts` is the kit's own.
      ['src/ui/App.vue', 'UiApp'],
      ['src/ui/button/index.vue', 'Button'],
      ['src/ui/forms/Row.vue', 'FormsRow'],
      ['src/ui/my-tile.vue', 'MyTile'],
      ['src/ui/Row.vue', 'Row'],
    ],
  );
});

test('a file the project has a name for keeps that name, and no other file takes it', () => {
  const paths = ['src/ui/Row.vue', 'src/ui/base/Button.vue', 'src/ui/loans/Row.vue'];
  const folder = read(
    Object.fromEntries(paths.map((path) => [path, '<template><p /></template>'])),
    {
      BaseButton: 'src/ui/base/Button.vue',
      LazyBaseButton: 'src/ui/base/Button.vue',
      Row: 'src/ui/loans/Row.vue',
      Elsewhere: 'src/pages/Elsewhere.vue',
    },
  );
  assert.deepEqual(
    folder.components.map(({ path, name }) => [path, name]),
    [
      ['src/ui/Row.vue', 'UiRow'],
      ['src/ui/base/Button.vue', 'BaseButton'],
      ['src/ui/loans/Row.vue', 'Row'],
    ],
  );
});

test('a comment on top of a setup is the words of the component, above an import or a macro', () => {
  const setup = (code: string): string =>
    `<script setup>\n/**\n * A stamp of a state. It is small.\n */\n${code}\n</script>\n`;
  const folder = read({
    'src/ui/Stamp.vue': setup("import { TONES } from './tones';\ndefineProps({ at: Number });"),
    'src/ui/Seal.vue': setup("defineEmits(['press']);"),
    'src/ui/Own.vue': setup(
      "import { TONES } from './tones';\n/** What it is. */\ndefineProps({ at: Number });",
    ),
    'src/ui/Late.vue': setup("const TONES = ['calm'];\ndefineProps({ at: Number });"),
    'src/ui/Call.vue': setup("const paging = usePaging();\ndefineEmits(['press']);"),
    'src/ui/Model.vue': setup('const text = defineModel();'),
  });
  assert.deepEqual(
    folder.components.map(({ name, words }) => [name, words.description]),
    [
      ['Stamp', 'A stamp of a state.'],
      ['Seal', 'A stamp of a state.'],
      ['Own', 'What it is.'],
      ['Late', ''],
      ['Call', ''],
      ['Model', ''],
    ],
  );
});

test('a file that does not parse is left out with the first line of why', () => {
  const folder = read({
    'src/ui/Open.vue': '<template><b></template>\n',
    'src/ui/Torn.vue': '<script setup>\nconst = 1;\n</script>\n',
    'src/ui/Whole.vue': '<template><b /></template>\n',
  });
  assert.deepEqual(
    folder.components.map(({ name }) => name),
    ['Whole'],
  );
  assert.deepEqual(
    folder.skipped.map(({ name }) => name),
    ['Open', 'Torn'],
  );
  assert.match(folder.skipped[0]?.why ?? '', /end tag/);
  assert.match(folder.skipped[1]?.why ?? '', /^[^\n]+$/);
  assert.equal(folder.types.length, 1);
});
