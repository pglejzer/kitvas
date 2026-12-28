import assert from 'node:assert/strict';
import { test } from 'node:test';
import { patchListeners } from '../../../../client/vue/draw/events.ts';

/** An invented element: it only hears events, and notes each listener added to it. */
class Heard extends EventTarget {
  added: string[] = [];
  override addEventListener(...args: Parameters<EventTarget['addEventListener']>): void {
    this.added.push(`${args[0]} ${JSON.stringify(args[2])}`);
    super.addEventListener(...args);
  }
}

const element = (): [Heard, Element] => {
  const target = new Heard();
  return [target, target as unknown as Element];
};
const fire = (target: EventTarget, type: string): void => {
  target.dispatchEvent(new Event(type));
};

test('a handler replaced on a later draw changes what the one listener calls', () => {
  const [target, el] = element();
  const calls: string[] = [];
  const first = { onClick: () => calls.push('first') };
  const second = { onClick: () => calls.push('second') };
  patchListeners(el, first, null);
  fire(target, 'click');
  patchListeners(el, second, first);
  fire(target, 'click');
  assert.deepEqual(calls, ['first', 'second']);
  assert.equal(target.added.length, 1);
});

test('a removed handler leaves', () => {
  const [target, el] = element();
  let calls = 0;
  const count = () => {
    calls += 1;
  };
  const both = { onClick: count, onFocusCapture: count };
  patchListeners(el, both, null);
  patchListeners(el, { onClick: undefined }, both);
  fire(target, 'click');
  fire(target, 'focus');
  assert.equal(calls, 0);
});

test('names and suffixes are read as Vue reads them', () => {
  const [target, el] = element();
  const run = () => {};
  patchListeners(
    el,
    {
      onKeyDown: run,
      onScrollPassive: run,
      onFocusCapture: run,
      onClickOnce: run,
      'on:ownName': run,
      'onUpdate:modelValue': run,
      onVnodeMounted: run,
      title: 'a',
    },
    null,
  );
  assert.deepEqual(target.added, [
    'key-down {}',
    'scroll {"passive":true}',
    'focus {"capture":true}',
    'click {"once":true}',
    'ownName {}',
    'update:model-value {}',
  ]);
});

test('a handler for once is heard once, also after a later draw', () => {
  const [target, el] = element();
  let calls = 0;
  const count = () => {
    calls += 1;
  };
  patchListeners(el, { onClickOnce: count }, null);
  fire(target, 'click');
  patchListeners(el, { onClickOnce: () => count() }, { onClickOnce: count });
  fire(target, 'click');
  assert.equal(calls, 1);
  assert.equal(target.added.length, 1);
});

test('a list of handlers runs in order until one stops the rest', () => {
  const [target, el] = element();
  const calls: string[] = [];
  patchListeners(
    el,
    {
      onClick: [
        () => calls.push('a'),
        (event: Event) => {
          calls.push('b');
          event.stopImmediatePropagation();
        },
        () => calls.push('c'),
      ],
    },
    null,
  );
  fire(target, 'click');
  assert.deepEqual(calls, ['a', 'b']);
});

test('an event made before the listener was attached is not heard', () => {
  const [first, one] = element();
  const [second, other] = element();
  let late = 0;
  patchListeners(one, { onClick: () => {} }, null);
  const event = new Event('click');
  first.dispatchEvent(event);
  patchListeners(
    other,
    {
      onClick: () => {
        late += 1;
      },
    },
    null,
  );
  second.dispatchEvent(event);
  assert.equal(late, 0);
});
