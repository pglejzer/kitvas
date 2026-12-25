// `kitvas-vue`, as the type reader and the types check of a draft see it: a kit's file that hands a
// Vue component over is a React component with that component's props.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { createTscChecker } from '../../../src/checks/adapters/tsc-checker.ts';
import { createTypeReader } from '../../../src/kit/adapters/type-reader.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';

const project = tempProject(['vue'], {
  'kit/Plate.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import { defineComponent } from 'vue';",
    '',
    'const Own = defineComponent({ props: { label: { type: String, required: true } } });',
    'export const Plate = onReact(Own);',
    '',
  ].join('\n'),
  'kit/Stand.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import { type Component, defineComponent, type FunctionalComponent, type PropType } from 'vue';",
    '',
    'type Made = { new (): object } | FunctionalComponent;',
    'const Own = defineComponent({',
    '  props: {',
    '    tag: { type: [String, Object, Function] as PropType<string | Made>, required: true },',
    '    is: { type: [String, Object] as PropType<string | Component>, required: true },',
    '    to: { type: [String, Object] as PropType<string | { path: string }>, required: true },',
    '  },',
    '});',
    'export const Stand = onReact(Own);',
    '',
  ].join('\n'),
  'kit/Flap.tsx': [
    "import type { RefAttributes } from 'react';",
    "import { onReact } from 'kitvas-vue';",
    "import { type DefineComponent, defineComponent } from 'vue';",
    '',
    'const own = defineComponent({',
    '  methods: {',
    '    toggle(event: Event) { return event; },',
    '    show(event: Event, beside?: Element) { return beside ?? event; },',
    '  },',
    '});',
    'export const Flap = onReact(own);',
    'declare const exposed: DefineComponent<{ open?: boolean }, { toggle: () => void }>;',
    'export const Hatch = onReact(exposed);',
    'const counts = defineComponent({ methods: { open(at: number) { return at; } } });',
    'export const Row = onReact(counts);',
    'export const Frame = (props: RefAttributes<HTMLDialogElement>) => null;',
    '',
  ].join('\n'),
  'kit/Holds.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import type { DefineComponent } from 'vue';",
    '',
    'type Plain = DefineComponent<{ at?: number }>;',
    'declare const Bar: Plain & { new (): { $slots: { start(): unknown } } };',
    'declare const Box: Plain & { new (): { $slots: { default(): unknown } } };',
    'declare const Input: { new (): { $props: { at?: number }; $slots: object } };',
    'declare const Bare: Plain;',
    // Its types name what it draws, or say nothing of it.
    "export const NamedBar = onReact<typeof Bar, 'start' | '*'>(Bar);",
    'export const NamedBox = onReact<typeof Box, never>(Box);',
    "export const NoneInput = onReact<typeof Input, '*'>(Input);",
    "export const CodeBar = onReact<typeof Bar, 'start' | 'default'>(Bar);",
    "export const CodeBare = onReact<typeof Bare, 'default'>(Bare);",
    'export const CodeNone = onReact<typeof Bare, never>(Bare);',
    "export const HandsOn = onReact<typeof Bare, '*'>(Bare);",
    'export const Unread = onReact(Bare);',
    '',
  ].join('\n'),
  'kit/Panel.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import type { Component, DefineComponent } from 'vue';",
    '',
    'declare const Own: DefineComponent<{',
    '  heading: string;',
    '  open?: boolean;',
    "  tone?: 'calm' | 'loud';",
    '  mark?: string | Component;',
    '}> & {',
    '  new (): {',
    '    $slots: Record<"heading" | "open" | "tone" | "mark", () => unknown> & {',
    '      foot(scope: { size: number }): unknown;',
    '    };',
    '  };',
    '};',
    "export const Panel = onReact<typeof Own, 'heading' | 'foot' | 'add-icon' | 'row.one'>(Own);",
    'declare const Bare: DefineComponent<{ heading?: string }>;',
    "export const Shelf = onReact<typeof Bare, 'heading' | 'menu'>(Bare);",
    '',
  ].join('\n'),
  'kit/Field.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import type { DefineComponent } from 'vue';",
    '',
    "declare const Own: DefineComponent<{ tone?: 'calm' | 'loud'; rowSize?: number }>;",
    'export const Field = onReact<',
    '  typeof Own,',
    "  'label',",
    "  'update:modelValue',",
    "  { 'tone'?: string; 'row-size'?: string; 'modelValue'?: string; 'label'?: string;",
    "    'value': number; 'format'?: { call(...args: unknown[]): unknown }['call'] }",
    '>(Own);',
    '',
  ].join('\n'),
  'kit/Frame.tsx': [
    "import { onReact, type Unsaid } from 'kitvas-vue';",
    "import type { DefineComponent } from 'vue';",
    '',
    '// A package that ships no types: the import of its component is `any`.',
    'const Own = JSON.parse("{}");',
    'declare const Typed: DefineComponent<{ open?: boolean }>;',
    "declare const Paired: DefineComponent<{ open?: boolean; 'onUpdate:visible'?: (value: boolean) => void }>;",
    "type Declared = { 'visible'?: boolean; 'src': string };",
    "export const Frame = onReact<typeof Own, 'foot', 'update:visible', Unsaid<typeof Own, Declared>>(Own);",
    'export const Known = onReact<typeof Typed, never, never, Unsaid<typeof Typed, Declared>>(Typed);',
    'export const Pair = onReact<typeof Paired, never, never, Unsaid<typeof Paired, Declared>>(Paired);',
    '',
  ].join('\n'),
  'field/src/tsx/index.tsx': [
    "import { Field } from '@kit';",
    '',
    'export const right = <Field value={1} format={(at: number) => at.toFixed()} />;',
    'export const wrong = <Field value={1} modelValue={2} />;',
    'export const wrongToo = <Field />;',
    '',
  ].join('\n'),
  'kit/Drawer.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import type { DefineComponent } from 'vue';",
    '',
    'declare const Own: DefineComponent<{',
    '  visible?: boolean;',
    '  modelValue?: string | null;',
    '  onPick?: (at: number) => void;',
    '}> & {',
    "  new (): { $emit: ((event: 'turn', by: number) => void) & ((event: 'hold') => void) };",
    '};',
    'export const Drawer = onReact<',
    '  typeof Own,',
    '  never,',
    '  | "update:visible" | "update:modelValue" | "update:page" | "hide" | "row-click" | "pick"',
    '  | "turn" | "hold"',
    '>(Own);',
    '',
  ].join('\n'),
  'kit/Grid.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import type { DefineComponent } from 'vue';",
    '',
    '// A row of any members, as a package writes it.',
    'type Data = Record<PropertyKey, ReturnType<typeof JSON.parse>>;',
    'declare const Own: DefineComponent<{',
    '  onPick?: (row: Data, at: string | number) => void;',
    '}> & {',
    '  new (): { $slots: { default(scope: { row: Data; at: number }): unknown } };',
    '};',
    'export const Grid = onReact(Own);',
    '',
  ].join('\n'),
  'kit/Cells.tsx': [
    "import { onReact } from 'kitvas-vue';",
    "import type { DefineComponent } from 'vue';",
    '',
    'declare const Own: DefineComponent<{ at?: number }> & {',
    '  new (): { $slots: { [name: `cell-${string}`]: (scope: { row: string }) => unknown } };',
    '};',
    'export const Cells = onReact<typeof Own, `cell-${string}`>(Own);',
    '// A form that a prop of its own has too.',
    'declare const Line: DefineComponent<{ steps?: number }> & {',
    '  new (): { $slots: { [name: `step${string}`]: (scope: { at: number }) => unknown } };',
    '};',
    'export const Track = onReact<typeof Line, `step${string}`>(Line);',
    'declare const Steps: DefineComponent<{ at?: number }> & {',
    '  new (): { $slots: { [name: `title-${number}`]: () => unknown } };',
    '};',
    'export const Stepped = onReact<typeof Steps>(Steps);',
    '',
  ].join('\n'),
  'cells/src/tsx/index.tsx': [
    "import { Cells, Track } from '@kit';",
    '',
    'export const right = <Cells at={1} cell-route={({ row }) => row.trim()} />;',
    'export const both = <Track steps={2} stepOne={({ at }) => at.toFixed()} />;',
    'export const wrong = <Cells cell-route={({ row }) => row.toFixed()} />;',
    '',
  ].join('\n'),
  'rows/src/tsx/index.tsx': [
    "import { Grid } from '@kit';",
    '',
    'type Row = { name: string };',
    'export const right = (',
    '  <Grid onPick={(row: Row, at: 1) => row.name + at}>{({ row }: { row: Row }) => row.name}</Grid>',
    ');',
    'export const wrong = <Grid onPick={(row: Row, at: boolean) => row.name + at} />;',
    'export const wrongToo = <Grid>{({ at }: { at: string }) => at}</Grid>;',
    '',
  ].join('\n'),
  'use/src/tsx/index.tsx': [
    "import { useState } from 'react';",
    "import { Drawer } from '@kit';",
    '',
    'export function Page() {',
    '  const [open, setOpen] = useState(false);',
    "  const [name, setName] = useState('');",
    '  return (',
    '    <Drawer',
    '      visible={open}',
    '      onUpdateVisible={setOpen}',
    '      modelValue={name}',
    '      onUpdateModelValue={setName}',
    '      onUpdatePage={(page) => setName(String(page))}',
    '      onHide={() => setOpen(false)}',
    '      onRowClick={(event: MouseEvent) => setName(event.type)}',
    '      onPick={(at) => setName(at.toFixed())}',
    '    />',
    '  );',
    '}',
    'export const wrong = <Drawer onUpdateVisible={(value: string) => value} />;',
    '',
  ].join('\n'),
  'kit/calls.ts': [
    "import { onHook } from 'kitvas-vue';",
    "import { ref } from 'vue';",
    '',
    'const own = (first: string) => ({ last: ref(first), add: (text: string) => text.length });',
    'const pick = <T,>(items: T[]) => ({ picked: ref(items[0]), all: () => items });',
    'export const useCalls = onHook(own);',
    'export const useWidth = onHook(() => ref(390));',
    'export const usePick = onHook(pick);',
    '',
  ].join('\n'),
  'calls/src/tsx/index.tsx': [
    "import { useCalls, usePick, useWidth } from '@kit';",
    '',
    'export function useRight(): string {',
    "  const { last, add } = useCalls('a');",
    '  return last.trim() + add(last).toFixed() + useWidth().toFixed();',
    '}',
    "export const useItems = (): string[] => usePick(['a']).all();",
    'export const useWrong = () => useCalls(1);',
    "export const useWrongToo = () => useCalls('a').last.value;",
    '',
  ].join('\n'),
  'work/src/tsx/index.tsx': [
    "import { Plate } from '@kit';",
    '',
    'export const right = <Plate label="Lunch" />;',
    'export const wrong = <Plate label={3} />;',
    '',
  ].join('\n'),
});

test("the type reader reads a Vue component's props through kitvas-vue", async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports, missing } = await read({ kind: 'repo', modules: ['kit/Plate.tsx'] });
  assert.deepEqual(missing, []);
  const plate = exports.find((entry) => entry.name === 'Plate');
  assert.equal(plate?.component, true);
  const label = plate?.signatures.at(-1)?.find((prop) => prop.name === 'label');
  assert.deepEqual(label?.type.kinds, ['string']);
  // React's props of a field's state are none of a component that declares none.
  const state = ['checked', 'defaultChecked', 'defaultValue', 'onChange', 'value'];
  assert.deepEqual(
    plate?.signatures.at(-1)?.filter((prop) => state.includes(prop.name)),
    [],
  );
});

test('a prop that takes a string or a Vue component takes a tag, and one that takes another object does not', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Stand.tsx'] });
  const props = exports.find((entry) => entry.name === 'Stand')?.signatures.at(-1) ?? [];
  const takesTag = (name: string): boolean | undefined =>
    props.find((prop) => prop.name === name)?.type.takesTag;
  assert.deepEqual(['tag', 'is', 'to'].map(takesTag), [true, true, false]);
});

test('a prop of words that a slot shares its name with takes both, and a slot only the code draws is a prop', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Panel.tsx'] });
  const typesOf = (name: string) =>
    new Map(
      exports
        .find((entry) => entry.name === name)
        ?.signatures.at(-1)
        ?.map((prop) => [prop.name, prop.type]),
    );
  const panel = typesOf('Panel');
  assert.equal(panel.get('heading')?.node, true);
  assert.deepEqual([panel.get('mark')?.takesElement, panel.get('mark')?.takesTag], [true, true]);
  // Content in the place of a flag or of a choice would take its value away.
  assert.deepEqual(panel.get('open')?.kinds, ['boolean']);
  assert.deepEqual([panel.get('tone')?.literals, panel.get('tone')?.kinds], [['calm', 'loud'], []]);
  // The types name `foot`, with what it is handed; only the code names the other.
  assert.equal(panel.get('foot')?.returns, 'node');
  assert.equal(panel.get('addIcon')?.element, true);
  assert.deepEqual(
    ['add-icon', 'row.one', 'rowOne'].filter((name) => panel.has(name)),
    [],
  );

  // What a prop takes is written as the types write it, without its empty values.
  const taken = new Map(
    exports.flatMap(({ signatures }) =>
      (signatures.at(-1) ?? []).map((prop) => [prop.name, prop.takes]),
    ),
  );
  assert.match(taken.get('foot') ?? '', /\(scope: \{ size: number;? \}\) => ReactNode/);
  assert.doesNotMatch(taken.get('foot') ?? '', /undefined/);
  assert.equal(taken.get('onClick'), undefined, 'one of React’s own');

  const shelf = typesOf('Shelf');
  assert.equal(shelf.get('heading')?.node, true);
  assert.equal(shelf.get('menu')?.element, true);
});

test('a prop only the run knows is taken with its type, and one the types know keeps its own', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Field.tsx'] });
  const props = exports[0]?.signatures.at(-1) ?? [];
  const prop = (name: string) => props.find((one) => one.name === name);
  assert.deepEqual([prop('tone')?.type.literals, prop('tone')?.type.kinds], [['calm', 'loud'], []]);
  // One prop, however its name is spelled.
  assert.deepEqual(prop('rowSize')?.type.kinds, ['number']);
  assert.deepEqual(
    [prop('modelValue')?.type.kinds, prop('modelValue')?.optional],
    [['string'], true],
  );
  assert.equal(prop('onUpdateModelValue')?.takes, '(value: string) => void');
  assert.equal(prop('label')?.type.node, true);
  // A name of a field's state counts as declared.
  assert.deepEqual([prop('value')?.type.kinds, prop('value')?.optional], [['number'], false]);
  assert.deepEqual(prop('format')?.type.kinds, ['callable']);

  const workingDir = join(project, 'field');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'Field.tsx'),
    project,
  });
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [
      ['src/tsx/index.tsx', 4],
      ['src/tsx/index.tsx', 5],
    ],
  );
});

test('a component without types takes the props it declares when it runs, one with types its own and those it tells the change of', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Frame.tsx'] });
  const own = (name: string) =>
    exports
      .find((one) => one.name === name)
      ?.signatures.at(-1)
      ?.filter((prop) => !prop.fromReact && !['className', 'style'].includes(prop.name))
      .map((prop) => [prop.name, prop.optional]);
  assert.deepEqual(own('Frame'), [
    ['visible', true],
    ['src', false],
    ['onUpdateVisible', true],
    ['foot', true],
  ]);
  assert.deepEqual(own('Known'), [['open', true]]);
  assert.deepEqual(own('Pair'), [
    ['open', true],
    ['onUpdateVisible', true],
    ['visible', true],
  ]);
});

test('a component takes children where its types or its code draw them, or neither can say', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Holds.tsx'] });
  assert.deepEqual(
    exports
      .filter((entry) => entry.signatures.at(-1)?.some((prop) => prop.name === 'children'))
      .map((entry) => entry.name)
      .sort(),
    ['CodeBar', 'CodeBare', 'HandsOn', 'NamedBox', 'Unread'],
  );
});

test('slots whose names have a form are one prop of that form, which a page fills under any such name', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Cells.tsx'] });
  const props = exports.find((entry) => entry.name === 'Cells')?.signatures.at(-1) ?? [];
  const cell = props.find((prop) => prop.name === 'cell-*');
  assert.deepEqual([cell?.optional, cell?.fromReact, cell?.type.returns], [true, false, 'node']);
  assert.match(cell?.takes ?? '', /\(scope: \{ row: string;? \}\) => ReactNode/);
  assert.equal(
    props.some((prop) => prop.name === 'children'),
    false,
  );
  // The first name is known only where a number stands in it.
  const stepped = exports.find((entry) => entry.name === 'Stepped')?.signatures.at(-1) ?? [];
  assert.equal(stepped.find((prop) => prop.name === 'title-*')?.first, 'title-1');
  assert.equal(cell?.first, undefined);

  const workingDir = join(project, 'cells');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'Cells.tsx'),
    project,
  });
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [['src/tsx/index.tsx', 5]],
  );
});

test('an event only the code declares is an optional callback under its React name', async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Drawer.tsx'] });
  const props = exports[0]?.signatures.at(-1)?.filter((prop) => !prop.fromReact) ?? [];
  assert.deepEqual(
    props
      .filter((prop) => prop.name.startsWith('on'))
      .map(({ name, optional, type }) => [name, optional, type.kinds])
      .sort(),
    [
      'onHide',
      'onHold',
      'onPick',
      'onRowClick',
      'onTurn',
      'onUpdateModelValue',
      'onUpdatePage',
      'onUpdateVisible',
    ].map((name) => [name, true, ['callable']]),
  );
  assert.deepEqual(props.find((prop) => prop.name === 'visible')?.type.kinds, ['boolean']);
  // No type tells what it hands over, and the kit says so in words a person knows.
  const takes = (name: string) => props.find((prop) => prop.name === name)?.takes;
  assert.equal(takes('onHide'), '(...args: unknown[]) => void');
  // What sends the event says its values.
  assert.deepEqual(['onTurn', 'onHold'].map(takes), ['(by: number) => void', '() => void']);
});

test('a handler of such an event takes a setter, a typed parameter or none, and `update:x` the type of `x`', async () => {
  const workingDir = join(project, 'use');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'Drawer.tsx'),
    project,
  });
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [['src/tsx/index.tsx', 20]],
  );
});

test('a listener and a slot that is handed data take the type a person gives that data, never one of another kind', async () => {
  const workingDir = join(project, 'rows');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'Grid.tsx'),
    project,
  });
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [
      ['src/tsx/index.tsx', 7],
      ['src/tsx/index.tsx', 8],
    ],
  );
});

test('a composable has its own parameters and gives its refs as their values', async () => {
  const workingDir = join(project, 'calls');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'calls.ts'),
    project,
  });
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [
      ['src/tsx/index.tsx', 8],
      ['src/tsx/index.tsx', 9],
    ],
  );
});

test("a component's own method that shows it is read from what its ref is given: `show` before `toggle`, with an event or nothing; one that takes something else and an element's own are not", async () => {
  const read = createTypeReader({ roots: [PLUGIN_ROOT] })(project, undefined, project);
  const { exports } = await read({ kind: 'repo', modules: ['kit/Flap.tsx'] });
  assert.deepEqual(
    exports.map(({ name, component, pushes }) => [name, component, pushes]),
    [
      ['Flap', true, [{ of: 'ref', path: ['show'], argument: 'event' }]],
      ['Hatch', true, [{ of: 'ref', path: ['toggle'], argument: 'nothing' }]],
      ['Row', true, []],
      ['Frame', true, []],
    ],
  );
  // React declares the ref: it is no prop of the package.
  const ref = exports[0]?.signatures.at(-1)?.find((prop) => prop.name === 'ref');
  assert.equal(ref?.fromReact, true);
});

test("a draft's types check holds a Vue component's props through kitvas-vue", async () => {
  const workingDir = join(project, 'work');
  const messages = await createTscChecker({ roots: [PLUGIN_ROOT] }).check({
    workingDir,
    entry: join(workingDir, 'src', 'tsx', 'index.tsx'),
    kitEntry: join(project, 'kit', 'Plate.tsx'),
    project,
  });
  // The kit's file has no error, and only the number given for a text is refused.
  assert.deepEqual(
    messages.map((message) => [message.file, message.line]),
    [['src/tsx/index.tsx', 4]],
  );
});
