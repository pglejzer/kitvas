// What the runtime tells a catalog page's reader (`client/vue/instance/reads.ts`). What the reader
// makes of it is in `test/client/frame/page/react/vue-contexts.test.ts`.

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { type ComponentOptions, createVNode } from 'vue';
import { app } from '../../../../client/vue/instance/app.ts';
import { inject, provide } from '../../../../client/vue/instance/hooks.ts';
import { type Instance, start } from '../../../../client/vue/instance/instance.ts';
import { type Reader, reader } from '../../../../client/vue/instance/reads.ts';

const told: string[] = [];
const own: unknown[] = [];
const bridged = new Map<unknown, unknown>();

Object.assign(reader, {
  own: (...contexts) => {
    own.push(...contexts);
  },
  bridged: (component, made) => {
    bridged.set(component, made);
  },
  missed: (key) => {
    told.push(`missed ${String(key)}`);
  },
  provided: (key) => {
    told.push(`provided ${String(key)}`);
  },
} satisfies Omit<Reader, 'held'>);

beforeEach(() => {
  told.length = 0;
});

function life(part: object, parent: Instance | null = null): Instance {
  const type = part as ComponentOptions;
  return start(type, createVNode(type), {}, parent, () => {});
}

test('an inject that finds no value is told, with a default or not, in read order', () => {
  life({
    setup() {
      inject('lane');
      assert.equal(inject('ink', 'plain'), 'plain');
      assert.equal(
        inject(Symbol('size'), () => 4, true),
        4,
      );
    },
  });
  assert.deepEqual(told, ['missed lane', 'missed ink', 'missed Symbol(size)']);
});

test('what a component or the application provides is not missed, an undefined value too', () => {
  app.provide('site', 'home');
  const above = life({
    setup() {
      provide('lane', undefined);
    },
  });
  life(
    {
      setup() {
        inject('lane');
        inject('site');
      },
    },
    above,
  );
  assert.deepEqual(told, ['provided lane']);
});

test('the inject and provide options are told as the calls are', () => {
  life({
    inject: { tone: { from: 'ink', default: 'plain' }, lane: { default: null } },
    provide: { shelf: 'oak' },
  });
  assert.deepEqual(told, ['missed ink', 'missed lane', 'provided shelf']);
});

test('the React contexts the runtime makes and each bridged component are told', async () => {
  const { onReact } = await import('../../../../client/vue/bridge/on-react.ts');
  const { Parent } = await import('../../../../client/vue/draw/draw.ts');
  const { Leaving, Waiting } = await import('../../../../client/vue/draw/builtins.ts');
  // The fourth is the one no other file takes.
  assert.equal(new Set(own).size, 4);
  for (const context of [Parent, Leaving, Waiting]) assert.ok(own.includes(context));
  const Crate = { name: 'Crate' } as ComponentOptions;
  const made = onReact(Crate);
  assert.equal(bridged.get(Crate), made);
});
