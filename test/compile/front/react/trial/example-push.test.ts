// A holder drawn beside a hidden element that pushes one item after the mount. A push the holder's
// prop makes is called on the value written for that prop; an export is called by its own name. A
// push whose callee is no member path of a prop or an export is not covered.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asBase, pushed } from '../../../../../src/compile/domain/front/react/trial/variants.ts';
import { ex, unit } from '../../../fixtures/react-trial.ts';

/** The hidden element: its ref runs once the holder has mounted, and the timer lets it subscribe. */
const pusher = (call: string): string =>
  `<span hidden ref={(e) => { if (e) setTimeout(() => { ${call}; }); }} />`;

// Every member holds the holder's name in words: whichever member it draws, the same words show.

test('pushed: a prop made by a call is hoisted, the call is made on it, each member of an object argument is the name in words', () => {
  const holder = unit('Holder', {
    alone: ex('<Holder store={makeStore()}>Holder</Holder>', ['Holder', 'makeStore']),
  });
  const code = '<Holder store={makeStore()}>{() => <span>Holder</span>}</Holder>';
  assert.deepEqual(
    pushed(holder, code, { of: 'store', path: ['add'], argument: ['title', 'note'] }),
    {
      title: 'Default',
      code: `{((s) => <><Holder store={s}>{() => <span>Holder</span>}</Holder>${pusher('s.add({ title: "Holder", note: "Holder" })')}</>)(makeStore())}`,
      imports: ['Holder', 'makeStore'],
    },
  );
});

test('pushed: a made value with braces of its own, a nested callee and a word argument', () => {
  const bus = unit('Bus', { alone: ex('<Bus feed={makeBus({ id: 1 })} />', ['Bus', 'makeBus']) });
  assert.equal(
    pushed(bus, '<Bus feed={makeBus({ id: 1 })} />', {
      of: 'feed',
      path: ['queue', 'remove'],
      argument: 'words',
    }).code,
    `{((s) => <><Bus feed={s} />${pusher('s.queue.remove("Bus")')}</>)(makeBus({ id: 1 }))}`,
  );
});

test('pushed: an export is called by its own name and imported, the holder written as it is', () => {
  const box = unit('ToastBox', { alone: ex('<ToastBox />', ['ToastBox']) });
  assert.deepEqual(
    pushed(box, '<ToastBox />', { of: '', path: ['notify', 'success'], argument: 'words' }),
    {
      title: 'Default',
      code: `<><ToastBox />${pusher('notify.success("Toast box")')}</>`,
      imports: ['ToastBox', 'notify'],
    },
  );
  const strip = unit('Strip', { alone: ex('<Strip />', ['Strip']) });
  assert.equal(
    pushed(strip, '<Strip />', { of: '', path: ['announce'], argument: ['text'] }).code,
    `<><Strip />${pusher('announce({ text: "Strip" })')}</>`,
  );
});

test('pushed: a method of the component itself is called by a click on a button beside it, given the event only where it takes one', () => {
  const flyout = unit('Flyout', { alone: ex('<Flyout tone="calm">Flyout</Flyout>', ['Flyout']) });
  const shownBy = (call: string): string =>
    `{((at) => <><button type="button" ref={(b) => { if (b) setTimeout(() => { const { left, bottom } = b.getBoundingClientRect(); b.addEventListener("click", at.show, { once: true }); b.dispatchEvent(new MouseEvent("click", { clientX: left, clientY: bottom })); }); }}>Open</button><Flyout ref={(c) => { if (c) at.show = ${call}; }} tone="calm">Flyout</Flyout></>)({ show: (_: MouseEvent) => {} })}`;
  const code = '<Flyout tone="calm">Flyout</Flyout>';
  assert.deepEqual(pushed(flyout, code, { of: 'ref', path: ['show'], argument: 'event' }), {
    title: 'Default',
    code: shownBy('(e) => { c.show(e); }'),
    imports: ['Flyout'],
  });
  assert.equal(
    pushed(flyout, code, { of: 'ref', path: ['open'], argument: 'nothing' }).code,
    shownBy('() => { c.open(); }'),
  );
});

// A class that React cannot draw, as it has no `render`: drawn through a subclass that has one.

test('asBase: a subclass with a render holding the name in words, drawn in place', () => {
  assert.deepEqual(asBase(unit('Base')), {
    title: 'Default',
    code: '{(() => { class Drawn extends Base { render() { return <span>Base</span>; } } return <Drawn />; })()}',
    imports: ['Base'],
  });
  assert.equal(
    asBase(unit('DataSource')).code,
    '{(() => { class Drawn extends DataSource { render() { return <span>Data source</span>; } } return <Drawn />; })()}',
  );
});
