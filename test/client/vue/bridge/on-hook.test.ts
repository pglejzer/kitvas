import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReactNode } from 'react';
import { type App, type ComponentOptions, computed, h, ref, type VNode } from 'vue';
import { onHook } from '../../../../client/vue/bridge/on-hook.ts';
import { onReact } from '../../../../client/vue/bridge/on-react.ts';
import { app } from '../../../../client/vue/instance/app.ts';
import { inject, provide } from '../../../../client/vue/instance/hooks.ts';
import { loadDep } from '../../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);
const el = React.createElement;

/** What `use` answers in each draw of one component, drawn twice: with 0, then with 1. */
function drawnTwice(use: (turn: number) => unknown): unknown[] {
  const answers: unknown[] = [];
  function Page(): ReactNode {
    const [turn, setTurn] = React.useState(0);
    answers.push(use(turn));
    if (turn === 0) setTurn(1);
    return null;
  }
  renderToStaticMarkup(el(Page));
  return answers;
}

test('a composable reads what a plugin provided, and a component above wins over it', () => {
  app.use({ install: (to: App) => to.provide('tone', 'light') });
  const useTone = onHook(() => ({ tone: inject('tone') }));
  function Label(): ReactNode {
    const { tone } = useTone() as { tone: string };
    return el('b', null, tone);
  }
  const provider: object = {
    name: 'Dark',
    setup: (_: unknown, { slots }: { slots: { default?(): VNode[] } }) => {
      provide('tone', 'dark');
      return () => h('section', slots.default?.());
    },
  };
  const Dark = onReact(provider as ComponentOptions);

  assert.equal(renderToStaticMarkup(el(Label)), '<b>light</b>');
  assert.equal(renderToStaticMarkup(el(Dark, null, el(Label))), '<section><b>dark</b></section>');
});

test('refs come unwrapped, in an object or alone, and a function as it is', () => {
  const notify = (): string => 'sent';
  const useCount = onHook((first: number) => {
    const count = ref(first);
    return { count, twice: computed(() => count.value * 2), notify };
  });
  const [counted] = drawnTwice(() => useCount(2)) as [Record<string, unknown>];
  assert.deepEqual([counted.count, counted.twice, counted.notify], [2, 4, notify]);

  const useWidth = onHook(() => ref(390));
  assert.deepEqual(drawnTwice(useWidth), [390, 390]);
  const useNotify = onHook(() => notify);
  assert.deepEqual(drawnTwice(useNotify), [notify, notify]);
  const useNothing = onHook(() => undefined);
  assert.deepEqual(drawnTwice(useNothing), [undefined, undefined]);
});

test('it runs once: a later draw has the same object, whatever its arguments', () => {
  const given: number[] = [];
  const useTurn = onHook((turn: number) => {
    given.push(turn);
    return { turn: ref(turn) };
  });
  const [first, second] = drawnTwice(useTurn);
  assert.ok(first !== undefined);
  assert.equal(second, first);
  assert.deepEqual(given, [0]);
});
