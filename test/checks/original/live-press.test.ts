// A control is read while the pointer is on it and down on it.
// Needs Chrome, Edge or Chromium; the test skips when none starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { inSession, measureOf, writePage } from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

test('a control is pressed in a kept state whose focus stands elsewhere, or nowhere', async (t) => {
  await inSession(t, async (session) => {
    const css = '.knob { padding: 8px 16px; } .knob-down:active { opacity: 0.5; }';
    const held = (more: string, mark: string) =>
      `<button type="button" class="knob${more}">Up</button><input value="0"${mark}>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'pressed.html'),
      css,
      `<div id="root"><p>${held('', '')}</p></div>`,
    );
    for (const mark of [' data-kv-focus=""', '']) {
      const html = `<p>${held(' knob-down', mark)}</p>`;
      const { frames } = await measureOf(session, page, [
        { state: 'active', control: 0, html, width: 1280 },
      ]);
      const pressed = frames.find(({ state }) => state === 'active');
      const knob = pressed?.facts.nodes.find(({ tag }) => tag === 'button');
      // Failed while focus was moved once the pointer was down: the browser then ends the press.
      assert.deepEqual(
        [knob?.opacity, pressed?.focus?.element ?? null],
        [0.5, mark === '' ? null : 'p > input'],
      );
    }
  });
});

// Failed while the scroll was given back before the fixed root stood in the page: only there is it
// narrower than what it holds.
test('a kept state of a fixed example stands scrolled to its control as the page did', async (t) => {
  await inSession(t, async (session) => {
    const css = [
      '.pane { position: fixed; inset: 0; overflow: auto; }',
      '.wide { width: 100vw; display: flex; justify-content: flex-end; }',
    ].join('\n');
    const pane = (more = '') =>
      `<div class="pane"><div class="wide"><button type="button"${more}>Close</button></div></div>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'fixed.html'),
      css,
      `<div id="root">${pane()}</div>`,
    );
    const kept = { state: 'hover' as const, control: 0, html: pane(' title="on"'), width: 1280 };
    const leftOf = async (states?: (typeof kept)[]) => {
      const { frames } = await measureOf(session, page, states);
      const over = frames.find(({ state }) => state === 'hover');
      return over?.facts.nodes.find(({ tag }) => tag === 'button')?.box[0];
    };
    const own = await leftOf();
    assert.ok(own !== undefined);
    assert.equal(await leftOf([kept]), own);
  });
});

test('the pointer goes to what stood under it in a kept state, wherever that stands now', async (t) => {
  await inSession(t, async (session) => {
    const css = [
      'button { display: block; padding: 8px 16px; }',
      'button:hover { opacity: 0.5; }',
      'button:active { opacity: 0.25; }',
      'button:focus-visible { outline: 2px solid red; }',
    ].join('\n');
    const page = writePage(
      join(tempDir('kitvas-press-'), 'moved.html'),
      css,
      '<div id="root"><p><button type="button">Up</button></p></div>',
    );
    const kept = (state: 'hover' | 'active', marks: string) => ({
      state,
      control: 0,
      html: `<p><button type="button">New</button><button type="button"${marks}>Up</button></p>`,
      width: 1280,
    });
    const { frames } = await measureOf(session, page, [
      kept('hover', ' data-kv-point="4 4"'),
      kept('active', ' data-kv-point="4 4" data-kv-focus=""'),
    ]);
    const seen = ['hover', 'active'].map((wanted) => {
      const frame = frames.find(({ state }) => state === wanted);
      const buttons = frame?.facts.nodes.filter(({ tag, text }) => tag === 'button' && !text) ?? [];
      return [buttons.map(({ opacity }) => opacity), frame?.outlines];
    });
    assert.deepEqual(seen, [
      [[1, 0.5], []],
      [[1, 0.25], []],
    ]);
  });
});

// Failed while focus a script gives after a key showed a ring the run had not seen.
test('focus a press left elsewhere with no ring shows none', async (t) => {
  await inSession(t, async (session) => {
    const pair = (mark: string) =>
      `<p><button type="button">Up</button><button type="button"${mark}>Next</button></p>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'ring.html'),
      'button:focus-visible { outline: 2px solid red; }',
      `<div id="root">${pair('')}</div>`,
    );
    const { frames } = await measureOf(session, page, [
      { state: 'active', control: 0, html: pair(' data-kv-focus=""'), width: 1280 },
    ]);
    const pressed = frames.find(({ state }) => state === 'active');
    assert.deepEqual([pressed?.focus?.element, pressed?.outlines], ['p > button[2]', []]);
  });
});

// Failed while every field was read as one that shows a ring after a press: only one typed in does.
test('focus a press on its label gives a radio shows no ring', async (t) => {
  await inSession(t, async (session) => {
    const choice = (mark: string) =>
      `<label><input type="radio" name="size"${mark}><button type="button">Small</button></label>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'choice.html'),
      'input:focus-visible { outline: 2px solid red; }',
      `<div id="root">${choice('')}</div>`,
    );
    const { frames } = await measureOf(session, page, [
      { state: 'active', control: 1, html: choice(' data-kv-focus=""'), width: 1280 },
    ]);
    const pressed = frames.find(({ state, control }) => state === 'active' && control === 1);
    assert.deepEqual([pressed?.focus?.element, pressed?.outlines], ['label > input', []]);
  });
});

test('a press ends for code that hears it let go on the body', async (t) => {
  await inSession(t, async (session) => {
    const script = [
      '<script>',
      "const step = document.querySelector('button');",
      'let again;',
      "step.addEventListener('mousedown', () => {",
      '  again = setTimeout(() => {',
      '    again = setInterval(() => { step.textContent += "+"; }, 10);',
      '  }, 500);',
      '});',
      "document.body.addEventListener('mouseup', () => clearTimeout(again));",
      '</script>',
    ].join('\n');
    const page = writePage(
      join(tempDir('kitvas-press-'), 'held.html'),
      'button { padding: 8px 16px; }',
      `<div id="root"><p><button type="button">Step</button><button type="button">Next</button></p></div>\n${script}`,
    );
    const { frames } = await measureOf(session, page);
    const last = frames.at(-1);
    const texts = last?.facts.nodes.flatMap(({ text }) => (text ? [text.characters] : []));
    // Failed while the press was let go outside the window, which only the root element hears.
    assert.deepEqual([last?.state, last?.control, texts], ['focus', 1, ['Step', 'Next']]);
  });
});

/** A page higher than the window, whose panel is open at rest and closed by `script` (`shut`). */
const openPanel = (name: string, script: string): string =>
  writePage(
    join(tempDir('kitvas-press-'), name),
    'p { height: 1200px; } button { padding: 8px 16px; } i { display: block; height: 8px; background: red; }',
    `<div id="root"><p><button type="button">Up</button><i></i></p></div>
<script>const shut = () => document.querySelector('i')?.remove();\n${script}</script>`,
  );

/** Each state read of `page`, and whether its panel is open in it. */
async function heldIn(
  session: Parameters<typeof measureOf>[0],
  page: string,
): Promise<[string, boolean][]> {
  const { frames } = await measureOf(session, page);
  return frames.map(({ state, facts }) => [state, facts.nodes.some(({ tag }) => tag === 'i')]);
}

const ALL_HELD = ['rest', 'hover', 'active', 'focus'].map((state) => [state, true]);

// Failed while the page heard the press let go off it as a click: the panel was closed for the
// focus of its control and for every control after it.
test('a press let go off the page is no click for its code', async (t) => {
  await inSession(t, async (session) => {
    const page = openPanel('panel.html', "document.addEventListener('click', shut);");
    assert.deepEqual(await heldIn(session, page), ALL_HELD);
  });
});

// Failed while the pointer left a pressed control for the code of the page too: what it drags stood
// elsewhere from then on, and in an example that stays open in the next window as well.
test('a press the pointer leaves drags nothing', async (t) => {
  await inSession(t, async (session) => {
    const script = [
      'let down = false;',
      "document.addEventListener('mousedown', () => { down = true; });",
      "document.addEventListener('mousemove', () => { if (down) shut(); });",
      "document.addEventListener('mouseup', () => { down = false; });",
    ].join('\n');
    assert.deepEqual(await heldIn(session, openPanel('dragged.html', script)), ALL_HELD);
  });
});

// Failed while the browser began a drag of its own as the pointer left a pressed link: the next
// presses of the page were lost in it.
test('a press the pointer leaves on a link takes nothing from the next press', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'linked.html'),
      'a, button { padding: 8px 16px; } button:active { opacity: 0.5; }',
      '<div id="root"><p><a href="#there">There</a><button type="button">Up</button></p></div>',
    );
    const { frames } = await measureOf(session, page);
    const pressed = frames.find(({ state, control }) => state === 'active' && control === 1);
    const knob = pressed?.facts.nodes.find(({ tag }) => tag === 'button');
    assert.deepEqual([knob?.opacity, pressed?.focus?.element ?? null], [0.5, 'p > button']);
  });
});

// Failed while any change of the markup was a state of a control that takes no focus: a copy is made
// without a class no sheet names, so its original had a state the copy never has.
test('a class no sheet names, left by the control before, is no state of one that takes no focus', async (t) => {
  await inSession(t, async (session) => {
    for (const [name, shown] of [
      ['wd-left', false],
      ['wd-marked', true],
    ] as const) {
      const page = writePage(
        join(tempDir('kitvas-press-'), `${name}.html`),
        'button, span { padding: 8px 16px; } .wd-marked { opacity: 0.5; }',
        `<div id="root"><p><button type="button">Up</button><span role="button">Down</span></p></div>
<script>document.querySelector('button').onblur = () => document.querySelector('p').classList.add('${name}');</script>`,
      );
      const { frames } = await measureOf(session, page);
      const focused = frames.some(({ state, control }) => state === 'focus' && control === 1);
      assert.equal(focused, shown, name);
    }
  });
});

// Failed while the page heard the window resized by its own picture: the panel was closed before
// anything was read.
test('the picture of a page resizes nothing for its code', async (t) => {
  await inSession(t, async (session) => {
    const page = openPanel('sized.html', "window.addEventListener('resize', shut);");
    assert.deepEqual(await heldIn(session, page), ALL_HELD);
  });
});

// Failed while the pressed state was read between the timers: the ripple was there or gone by how
// long the read took.
test('what a press starts and ends by short timers is over when its state is read', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'ripple.html'),
      'button { padding: 8px 16px; } i { display: block; height: 8px; background: red; }',
      `<div id="root"><p><button type="button">Up</button></p></div>
<script>
document.querySelector('button').onpointerdown = ({ target }) => {
  const ripple = document.createElement('i');
  setTimeout(() => target.append(ripple), 50);
  setTimeout(() => ripple.remove(), 280);
};
</script>`,
    );
    const { frames } = await measureOf(session, page);
    const pressed = frames.find(({ state }) => state === 'active');
    assert.deepEqual(
      pressed?.facts.nodes.filter(({ tag }) => tag === 'i'),
      [],
    );
  });
});

// Failed while only markup was put in the page: it cannot open them, so the browser hid the
// popover and drew the dialog in the page.
test('what code opened above the page stands open, at rest, in a kept state and after it', async (t) => {
  await inSession(t, async (session) => {
    const held = (more = '') =>
      `<div${more}><div popover="manual" data-kv-layer="popover"><p>Menu</p></div><dialog open data-kv-layer="modal"><button type="button">Go</button></dialog></div>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'layers.html'),
      'dialog { max-height: 40px; } dialog:modal { opacity: 0.5; }',
      `<div id="root">${held()}</div>`,
    );
    const kept = { state: 'hover' as const, control: 0, html: held(' title="on"'), width: 1280 };
    const { frames } = await measureOf(session, page, [kept]);
    const seen = frames.map(({ state, focus, facts }) => [
      state,
      facts.nodes.some(({ text }) => text?.characters === 'Menu'),
      facts.nodes.find(({ tag }) => tag === 'dialog')?.opacity,
      focus?.element ?? null,
    ]);
    assert.deepEqual(seen.slice(0, 2), [
      ['rest', true, 0.5, null],
      ['hover', true, 0.5, null],
    ]);
    assert.ok(
      seen.length > 2 && seen.every(([, menu, opacity]) => menu === true && opacity === 0.5),
    );
  });
});

// Failed while the kept picture was read by what it holds, and the one the kit's page made by an
// address of that page: the same picture differed.
test('a picture a page made itself is read as one in the markup kept of it', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'picture.html'),
      '',
      '<div id="root"><p><button type="button">Go</button></p></div>',
    );
    const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>')}`;
    const html = `<p><button type="button">Go</button><img data-kv-blob src="${picture}"></p>`;
    const { frames } = await measureOf(session, page, [
      { state: 'hover', control: 0, html, width: 1280 },
    ]);
    const paints = frames
      .find(({ state }) => state === 'hover')
      ?.facts.nodes.flatMap((node) => node.paints);
    assert.deepEqual(
      paints?.flatMap((paint) => (paint.kind === 'image' ? [paint.src] : [])),
      ['blob:'],
    );
  });
});

test('a list with nothing chosen shows nothing in a kept state', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'list.html'),
      '',
      '<div id="root"><p><button type="button">Go</button></p></div>',
    );
    const html =
      '<p><button type="button">Go</button><select data-kv-prop-selected-index="-1"><option>one</option></select></p>';
    const { frames } = await measureOf(session, page, [
      { state: 'hover', control: 0, html, width: 1280 },
    ]);
    const over = frames.find(({ state }) => state === 'hover');
    assert.ok(over?.facts.nodes.some(({ tag }) => tag === 'select'));
    assert.ok(!over?.facts.nodes.some(({ text }) => text?.characters === 'one'));
  });
});

test('an element of a kept state is drawn in its own tree', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'tree.html'),
      '',
      '<div id="root"><p><button type="button">Go</button></p></div>',
    );
    const html =
      '<p><button type="button">Go</button><tiny-chip><template shadowrootmode="open"><style>:host { display: block; height: 70px; }</style></template></tiny-chip></p>';
    const { frames } = await measureOf(session, page, [
      { state: 'hover', control: 0, html, width: 1280 },
    ]);
    const over = frames.find(({ state }) => state === 'hover');
    const around = over?.facts.nodes.find(({ tag }) => tag === 'p');
    assert.equal(around?.box[3], 91);
  });
});

// Failed while such an element was asked itself: nothing it had drawn was read.
test('what an element drew is read though its own code answers for its children', async (t) => {
  await inSession(t, async (session) => {
    const own = ['children', 'childNodes'].map(
      (key) =>
        `Object.defineProperty(document.querySelector('tiny-field'), '${key}', { value: [] });`,
    );
    const page = writePage(
      join(tempDir('kitvas-press-'), 'answers.html'),
      'input { outline: 2px solid red; }',
      `<div id="root"><tiny-field><p><input /></p></tiny-field></div><script>${own.join('')}</script>`,
    );
    const { frames } = await measureOf(session, page);
    const rest = frames.find(({ state }) => state === 'rest');
    assert.ok(rest?.facts.nodes.some(({ tag }) => tag === 'input'));
    assert.deepEqual(
      rest?.outlines.map(({ element }) => element),
      ['tiny-field > p > input'],
    );
  });
});

// Failed while the pages some packages put in a part to hear its size were pointed at: the markup
// kept of an original has none.
test('a blank page in a part is no element and no control of it', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'blank.html'),
      '',
      '<div id="root"><p>Go<object tabindex="-1" type="text/html" data="about:blank"></object></p></div>',
    );
    const { frames } = await measureOf(session, page);
    assert.deepEqual(
      frames.map(({ state }) => state),
      ['rest'],
    );
    assert.ok(!frames[0]?.facts.nodes.some(({ tag }) => tag === 'object'));
  });
});

// Failed while a copy was read with focus on a control whose code gives it up at once: the state
// kept of the original stands with focus nowhere, and nothing is read of it.
test('focus a control gives up on a timer is no state of it', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'quick.html'),
      '',
      `<div id="root"><p tabindex="-1">Go</p></div><script>
        const one = document.querySelector('p');
        one.addEventListener('focus', () => setTimeout(() => one.blur()));
      </script>`,
    );
    const { frames } = await measureOf(session, page, []);
    assert.deepEqual(
      frames.map(({ state }) => state),
      ['rest', 'hover', 'active'],
    );
  });
});

// Failed while the popover was opened from nowhere: the browser had no element to place it at.
test('a popover stands at the element that opened it', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'source.html'),
      'button { margin: 100px 0 0 300px; height: 20px; } [popover] { position-area: bottom; margin: 0; border: 0; padding: 0; }',
      '<div id="root"><div><button type="button" data-kv-source="0">Open</button><nav popover="manual" data-kv-layer="popover 0">Menu</nav></div></div>',
    );
    const { frames } = await measureOf(session, page, []);
    const menu = frames[0]?.facts.nodes.find(({ tag }) => tag === 'nav');
    const button = frames[0]?.facts.nodes.find(({ tag }) => tag === 'button');
    assert.equal(menu?.box[1], (button?.box[1] ?? 0) + 20);
  });
});

// Failed while the root stayed inert: the code of a dialog makes the page behind it so, and the
// dialog stands in that page again, where nothing takes the pointer.
test('a dialog that made the page behind it inert takes the pointer once it stands in the root', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'behind.html'),
      '',
      `<div id="root"></div><script>
        const dialog = document.createElement('p');
        dialog.tabIndex = 0;
        dialog.textContent = 'Sure?';
        document.body.append(dialog);
        document.getElementById('root').inert = true;
      </script>`,
    );
    const { frames } = await measureOf(session, page, []);
    assert.deepEqual(
      frames.map(({ state }) => state),
      ['rest', 'hover', 'active', 'focus'],
    );
  });
});

// Failed while the code that closed the dialog looked for it at the end of the page, where it drew
// it, and threw: the dialog stayed open in the copy alone.
test('a dialog that stands in the root is gone once its code takes it off the page', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'closes.html'),
      '',
      `<div id="root"></div><script>
        const dialog = document.createElement('p');
        dialog.tabIndex = 0;
        dialog.textContent = 'Sure?';
        dialog.addEventListener('pointerdown', () => document.body.removeChild(dialog));
        document.body.append(dialog);
      </script>`,
    );
    const { frames } = await measureOf(session, page, []);
    assert.deepEqual(
      frames.map(({ state, facts }) => [state, facts.nodes.some(({ tag }) => tag === 'p')]),
      [
        ['rest', true],
        ['hover', true],
        ['active', false],
      ],
    );
  });
});

// Failed while a state counted only where focus landed: the run of a package keeps each one whose
// markup is no longer rest's, so its original had a state the copy lacked.
test('a control that hides once it is focused has a focus state', async (t) => {
  await inSession(t, async (session) => {
    const page = writePage(
      join(tempDir('kitvas-press-'), 'hides.html'),
      '',
      `<div id="root"><div style="height: 40px"><p tabindex="0">Name</p></div></div><script>
        const name = document.querySelector('p');
        name.addEventListener('focus', () => { name.hidden = true; });
      </script>`,
    );
    const { frames } = await measureOf(session, page);
    assert.deepEqual(
      frames.map(({ state }) => state),
      ['rest', 'hover', 'active', 'focus'],
    );
  });
});

// Failed while the scroll a press left was read as a change of the markup: the run writes it as a
// mark, and the copy's own markup says nothing of a scroll.
test('a state that differs from rest by a mark of the run alone is no focus state', async (t) => {
  await inSession(t, async (session) => {
    const list = (mark: string): string =>
      `<div${mark} style="height: 40px; overflow: auto"><button style="height: 90px">One</button></div>`;
    const page = writePage(
      join(tempDir('kitvas-press-'), 'scrolled.html'),
      '',
      `<div id="root">${list('')}</div>`,
    );
    const html = list(' data-kv-prop-scroll-top="20"');
    const { frames } = await measureOf(session, page, [
      { state: 'focus', control: 0, width: 1280, html },
    ]);
    assert.ok(!frames.some(({ state }) => state === 'focus'));
  });
});
