import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type ComponentOptions, h } from 'vue';
import {
  current,
  type Instance,
  start,
  type Values,
} from '../../../../client/vue/instance/instance.ts';
import { splitProps } from '../../../../client/vue/instance/props.ts';

const run = (type: ComponentOptions): Instance => start(type, h(type), {}, null, () => {});

const listener = (): void => {};
const fallback = (): string => 'made';

test('what a parent gives is split into props and attrs, cast as Vue casts it', () => {
  const Part = {
    props: {
      label: String,
      size: { type: Number, default: 2 },
      open: Boolean,
      flag: [Boolean, String],
      text: [String, Boolean],
      roundTop: Boolean,
      format: { type: Function, default: fallback },
    },
    emits: ['pick', 'update:modelValue'],
  } as ComponentOptions;
  const bare = {
    label: undefined,
    size: 2,
    open: false,
    flag: false,
    text: false,
    roundTop: false,
    format: fallback,
  };
  const cases: [name: string, raw: Values | null, props: Values, attrs: Values][] = [
    ['nothing', null, {}, {}],
    ['an empty Boolean', { open: '' }, { open: true }, {}],
    ['its own name', { open: 'open' }, { open: true }, {}],
    ['another string', { open: 'no' }, { open: 'no' }, {}],
    ['Boolean given as undefined', { open: undefined }, { open: undefined }, {}],
    ['Boolean before String', { flag: '' }, { flag: true }, {}],
    ['String before Boolean', { text: '' }, { text: '' }, {}],
    ['kebab name', { 'round-top': 'round-top' }, { roundTop: true }, {}],
    ['camel name', { roundTop: '' }, { roundTop: true }, {}],
    ['undefined takes the default', { size: undefined }, {}, {}],
    [
      'reserved names',
      { key: 1, ref: 'a', ref_for: true, ref_key: 'a', onVnodeMounted: listener },
      {},
      {},
    ],
    [
      'listeners of declared events',
      { onPick: listener, onPickOnce: listener, 'onUpdate:modelValue': listener },
      {},
      {},
    ],
    [
      'other names',
      { onOther: listener, online: 'x', 'data-id': '1' },
      {},
      { onOther: listener, online: 'x', 'data-id': '1' },
    ],
  ];
  for (const [name, raw, props, attrs] of cases) {
    const got = splitProps(run(Part), raw);
    assert.deepEqual(got, { props: { ...bare, ...props }, attrs }, name);
  }
});

test('a default made by a factory is made once, with the instance current', () => {
  const made: { instance: Instance | null; given: Values }[] = [];
  const Part = {
    props: {
      tone: String,
      list: {
        type: Array,
        default: (given: Values) => {
          made.push({ instance: current(), given });
          return [given.tone];
        },
      },
    },
  } as ComponentOptions;
  const inst = start(Part, h(Part, { tone: 'warm' }), {}, null, () => {});
  const first = splitProps(inst, { tone: 'warm' }).props.list;
  const second = splitProps(inst, { tone: 'cold' }).props.list;
  assert.deepEqual(first, ['warm']);
  assert.equal(second, first);
  assert.equal(made.length, 1);
  assert.equal(made[0]?.instance, inst);
  assert.equal(made[0]?.given.tone, 'warm');
});
