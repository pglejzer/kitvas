// The measure itself on pages a test writes, as the step `original` reads an original and its
// copy: what a run kept of a page, the pointer, a press and focus. Needs Chrome, Edge or Chromium;
// the tests skip when none starts.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { originalPage } from '../../../src/checks/domain/kit/original-page.ts';
import {
  lookScore,
  type MeasureReport,
  type MeasureState,
  ORIGINAL_NOISE,
  quiet,
} from '../../../src/checks/index.ts';
import { describeIr, keptInPlace } from '../../../src/compile/index.ts';
import { componentOf, irOf, noValues } from '../../compile/fixtures/ir.ts';
import { TINY_BODY } from '../../compile/fixtures/ir-in-place.ts';
import {
  inSession,
  type Measured,
  measureOf,
  writePage,
} from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

test('a class added on focus marks the state as set by script', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.knob { font: 14px/20px Arial, sans-serif; padding: 8px 16px; }',
      '.knob-lit { outline: 2px solid #b03030; }',
    ].join('\n');
    const root = '<div id="root"><button type="button" class="knob">Mark</button></div>';
    const script = [
      '<script>',
      "const knob = document.querySelector('.knob');",
      "knob.addEventListener('focus', () => knob.classList.add('knob-lit'));",
      "knob.addEventListener('blur', () => knob.classList.remove('knob-lit'));",
      '</script>',
    ].join('\n');
    const lit = await measureOf(
      session,
      writePage(join(dir, 'lit.html'), css, `${root}\n${script}`),
    );
    const plain = await measureOf(session, writePage(join(dir, 'plain.html'), css, root));
    const scripted = (report: Measured, state: MeasureState) =>
      report.frames.find((frame) => frame.state === state)?.scripted;
    assert.deepEqual(
      [scripted(lit, 'rest'), scripted(lit, 'hover'), scripted(lit, 'focus')],
      [false, false, true],
    );
    // Without the script nothing changes the markup: no state is set by script.
    assert.deepEqual(
      plain.frames.map((frame) => [frame.state, frame.scripted]),
      [
        ['rest', false],
        ['hover', false],
        ['active', false],
        ['focus', false],
      ],
    );
  });
});

test('a class named by data-kv-focus-class stands while focus is inside: the original focus frame equals a copy that shows the look with :focus-within', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const base = '.wrap { padding: 6px; } .wrap input { font: 14px/20px Arial, sans-serif; }';
    const field = (attribute: string) =>
      `<div class="wrap"${attribute}><input type="text" aria-label="Name"></div>`;
    const original = join(dir, 'original.html');
    writeFileSync(
      original,
      originalPage({
        markup: field(' data-kv-focus-class="lit"'),
        styles: [{ css: `${base}\n.wrap.lit { outline: 2px solid #b03030; }`, scope: undefined }],
        base: `${pathToFileURL(dir).href}/`,
        frame: '',
        shell: undefined,
      }),
    );
    const copy = writePage(
      join(dir, 'copy.html'),
      `${base}\n.wrap:focus-within { outline: 2px solid #b03030; }`,
      `<div id="root">${field('')}</div>`,
    );
    const theirs = await measureOf(session, original);
    const mine = await measureOf(session, copy);
    const frame = (report: Measured, state: MeasureState) =>
      report.frames.find((one) => one.state === state);
    // At rest the class is absent: no ring on either side.
    assert.deepEqual(frame(theirs, 'rest')?.outlines, frame(mine, 'rest')?.outlines);
    const ring = frame(mine, 'focus')?.outlines.map((one) => one.value) ?? [];
    assert.ok(
      ring.some((value) => /^2px solid rgb\(176, 48, 48\)/.test(value)),
      `the copy shows the ring: ${ring}`,
    );
    assert.deepEqual(frame(theirs, 'focus')?.outlines, frame(mine, 'focus')?.outlines);
    assert.deepEqual(
      [frame(theirs, 'focus')?.scripted, frame(mine, 'focus')?.scripted],
      [true, false],
    );
  });
});

test('a field on the page marks no state as set by script', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.field { font: 14px/20px Arial, sans-serif; padding: 8px; }';
    // The shot hides the caret through each field's inline style and leaves the attribute behind.
    const root = '<div id="root"><input class="field" type="text" aria-label="Name"></div>';
    const report = await measureOf(session, writePage(join(dir, 'field.html'), css, root));
    assert.deepEqual(
      report.frames.map((frame) => [frame.state, frame.scripted]),
      [
        ['rest', false],
        ['hover', false],
        ['active', false],
        ['focus', false],
      ],
    );
  });
});

/** A frame's state, control, whether a script set it, and where focus is. */
const told = (frame: Measured['frames'][number]) => [
  frame.state,
  frame.control,
  frame.scripted,
  frame.focus,
];

test('a state a run kept stands in the original while it is read at its width, and the page at rest comes back after it', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.knob { font: 14px/20px Arial, sans-serif; padding: 8px 16px; }',
      '.knob-lit { outline: 2px solid #b03030; }',
    ].join('\n');
    const knob = (lit: string) => `<button type="button" class="knob${lit}">Mark</button>`;
    const next = '<button type="button" class="knob">Next</button>';
    const page = writePage(join(dir, 'kept.html'), css, `<div id="root">${knob('')}${next}</div>`);
    // What a package's own code leaves once its first button has focus: a class, focus on it.
    const lit = `${knob(' knob-lit" data-kv-focus="')}${next}`;
    // One kept in a narrower window is not read in this one.
    const narrow = `${knob('')}<button type="button" class="knob knob-lit" data-kv-focus="">Next</button>`;
    const report = await measureOf(session, page, [
      { state: 'focus', control: 0, html: lit, width: 1280 },
      { state: 'focus', control: 1, html: narrow, width: 390 },
    ]);
    const first = { place: '/0', element: 'button[1]' };
    const second = { place: '/1', element: 'button[2]' };
    assert.deepEqual(report.frames.map(told), [
      ['rest', -1, false, null],
      ['hover', 0, false, null],
      ['active', 0, false, first],
      // Read on the recording: set by script, the ring its class draws, focus where it marks.
      ['focus', 0, true, first],
      // The second control is read on the page's own markup again.
      ['hover', 1, false, null],
      ['active', 1, false, second],
      ['focus', 1, false, second],
    ]);
    const ring = report.frames[3]?.outlines.map((one) => one.value) ?? [];
    assert.equal(ring.length, 1);
    assert.match(ring[0] ?? '', /^2px solid rgb\(176, 48, 48\)/);
  });
});

// Failed while the walk went on after such a state: the next control was read on markup the
// package's code had already taken off the page.
test('a state that took the example off the page, or hid all of it, ends its walk', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const root =
      '<div id="root"><button type="button">A</button><button type="button">B</button></div>';
    const page = writePage(join(dir, 'closed.html'), '', root);
    for (const html of ['', '<div style="display: none"><button type="button">B</button></div>']) {
      const report = await measureOf(session, page, [
        { state: 'focus', control: 0, html, width: 1280 },
      ]);
      assert.deepEqual(
        report.frames.map(({ state, control }) => [state, control]),
        [
          ['rest', -1],
          ['hover', 0],
          ['active', 0],
        ],
      );
    }
  });
});

test('a rest a run kept at its width stands from the start, its controls read there', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.band { font: 14px/20px Arial, sans-serif; } .band-wide { width: 300px; }';
    const band = (wide: string) => `<button type="button" class="band${wide}">Band</button>`;
    const page = writePage(join(dir, 'rest.html'), css, `<div id="root">${band('')}</div>`);
    const report = await measureOf(session, page, [
      { state: 'rest', control: -1, html: band(' band-wide'), width: 1280 },
      { state: 'rest', control: -1, html: band(' band-narrow'), width: 390 },
      { state: 'focus', control: 0, html: band('" data-kv-focus="'), width: 1280 },
    ]);
    const wide = report.frames.map(({ facts }) => facts.nodes[0]?.box[2] === 300);
    // Rest, hover and press are read off the rest kept at this width; the kept focus is not wide.
    assert.deepEqual(wide, [true, true, true, false]);
  });
});

// Failed before the swap kept the page's scroll: the kept press stood in a list scrolled back to
// its top, its items 40 px lower than under the pointer a moment before.
test('a state a run kept stands scrolled as the page stood when it is swapped in', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.reel { height: 60px; overflow: auto; }',
      '.reel button { display: block; height: 40px; font: 14px/20px Arial, sans-serif; }',
    ].join('\n');
    const reel = (down: number, scrolled = '') =>
      `<div class="reel"${scrolled}>${[0, 1, 2, 3]
        .map((at) => `<button type="button"${at === down ? ' class="down"' : ''}>${at}</button>`)
        .join('')}</div>`;
    const page = writePage(join(dir, 'reel.html'), css, `<div id="root">${reel(-1)}</div>`);
    const report = await measureOf(session, page, [
      { state: 'hover', control: 2, html: reel(-1), width: 1280 },
      { state: 'active', control: 2, html: reel(2), width: 1280 },
      {
        state: 'focus',
        control: 2,
        html: reel(2, ' data-kv-prop-scroll-top="100" data-kv-focus="ring"'),
        width: 1280,
      },
    ]);
    const top = (state: MeasureState, control = 2) =>
      report.frames
        .find((frame) => frame.state === state && frame.control === control)
        ?.facts.nodes.filter((node) => node.tag === 'button')[2]?.box[1];
    // The pointer brought the third item into the middle of the list; the kept hover holds it there.
    assert.notEqual(top('hover'), top('rest', -1));
    // Failed while the page's own nodes came back unscrolled after a swap: the kept press, swapped
    // in after the kept hover, stood at the list's top.
    assert.equal(top('active'), top('hover'));
    // Failed while a scroll the run kept with the state was not read: the package's code had moved
    // the list with focus, and the kept focus stood where the pointer had left it.
    assert.equal(top('focus'), (top('rest', -1) ?? 0) - 100);
  });
});

// Failed before what focus scrolled was put back: the copy's code scrolls its hidden box on focus,
// and the original, which has no code here, stood as the pointer's step had left it.
test('a box that hides its overflow stands under a press and with focus as it stood before focus scrolled it', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    /** Where the button the strip cuts stands under the pointer, under a press and with focus. */
    const lefts = async (overflow: string, onfocus: string) => {
      const css = `.strip { display: flex; width: 100px; overflow: ${overflow}; } button { flex: none; width: 80px; }`;
      const button = `<button type="button" onfocus="${onfocus}">Go</button>`;
      const root = `<div id="root"><div class="strip">${button.repeat(3)}</div></div>`;
      const { frames } = await measureOf(session, writePage(join(dir, 'strip.html'), css, root));
      return frames
        .filter((frame) => frame.control === 1)
        .map(({ facts }) => facts.nodes.filter((node) => node.tag === 'button')[1]?.box[0]);
    };
    const still = await lefts('hidden', '');
    assert.equal(still.length, 3);
    const back = 'this.parentElement.scrollLeft = 0';
    assert.deepEqual(await lefts('hidden', back), still);
    // One a person scrolls keeps what the page's code made of it.
    assert.notDeepEqual(await lefts('auto', back), still);
  });
});

// Failed before the read began with nothing focused: rest and the hover held the focus the page's
// script gave at its start, where a run's walk of the original had taken it off.
test("focus the page's script gives at its start is no part of rest or of the pointer's states", async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.knob { font: 14px/20px Arial, sans-serif; padding: 8px 16px; }';
    const body = [
      '<div id="root"><button type="button" class="knob">Mark</button></div>',
      "<script>document.querySelector('.knob').focus();</script>",
    ].join('');
    const report = await measureOf(session, writePage(join(dir, 'start.html'), css, body));
    assert.deepEqual(report.frames.slice(0, 2).map(told), [
      ['rest', -1, false, null],
      ['hover', 0, false, null],
    ]);
  });
});

test('the pointer and a press reach the markup a kept state holds', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.knob { font: 14px/20px Arial, sans-serif; padding: 8px 16px; }',
      '.knob-over:hover { opacity: 0.25; }',
      '.knob-down:active { opacity: 0.5; }',
    ].join('\n');
    const knob = (more: string) => `<button type="button" class="knob${more}">Mark</button>`;
    const page = writePage(join(dir, 'pressed.html'), css, `<div id="root">${knob('')}</div>`);
    const report = await measureOf(session, page, [
      { state: 'hover', control: 0, html: knob(' knob-over'), width: 1280 },
      { state: 'active', control: 0, html: knob(' knob-down" data-kv-focus="'), width: 1280 },
    ]);
    const opacity = (state: MeasureState) =>
      report.frames
        .find((frame) => frame.state === state)
        ?.facts.nodes.find((node) => node.tag === 'button')?.opacity;
    // Each rule holds only under the pointer, or under a press, on the markup the state holds.
    assert.deepEqual(
      [opacity('rest'), opacity('hover'), opacity('active'), opacity('focus')],
      [1, 0.25, 0.5, 1],
    );
    assert.deepEqual(report.frames.map(told), [
      ['rest', -1, false, null],
      ['hover', 0, true, null],
      ['active', 0, true, { place: '/0', element: 'button' }],
      ['focus', 0, false, { place: '/0', element: 'button' }],
    ]);
  });
});

test('a pressed element whose mark says ring shows one, as focus a script gave it before the press left it', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.knob { font: 14px/20px Arial, sans-serif; padding: 8px 16px; }';
    const knob = (more: string) => `<button type="button" class="knob${more}>Mark</button>`;
    const page = writePage(join(dir, 'ring.html'), css, `<div id="root">${knob('"')}</div>`);
    const rings = async (mark: string) => {
      const report = await measureOf(session, page, [
        {
          state: 'active',
          control: 0,
          html: knob(` knob-down" data-kv-focus="${mark}"`),
          width: 1280,
        },
      ]);
      return report.frames.find((frame) => frame.state === 'active')?.outlines.length;
    };
    assert.deepEqual([await rings('ring'), await rings('')], [1, 0]);
  });
});

test('a control that learns it was left by a timer is given focus after that, as it was left', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.knob { font: 14px/20px Arial, sans-serif; } .knob-lit { opacity: 0.5; }';
    const root = '<div id="root"><button type="button" class="knob">Mark</button></div>';
    const script = [
      '<script>',
      "const knob = document.querySelector('.knob');",
      "knob.addEventListener('focus', () => knob.classList.add('knob-lit'));",
      "knob.addEventListener('blur', () => setTimeout(() => knob.classList.remove('knob-lit'), 150));",
      '</script>',
    ].join('\n');
    const page = writePage(join(dir, 'left.html'), css, `${root}\n${script}`);
    const { frames } = await measureOf(session, page);
    const focused = frames.find((frame) => frame.state === 'focus');
    assert.equal(focused?.facts.nodes.find((node) => node.tag === 'button')?.opacity, 0.5);
  });
});

test("focus a page's script moves off the control is read where it lands, as set by script; a kept state that marks that element reads the same", async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = '.rail, .rail-action { font: 14px/20px Arial, sans-serif; padding: 4px; }';
    const rail = (mark: string) =>
      `<div class="rail" tabindex="-1"><span class="rail-action" tabindex="-1"${mark}>Go</span></div>`;
    const root = `<div id="root">${rail('')}</div>`;
    const script = [
      '<script>',
      "const rail = document.querySelector('.rail');",
      "rail.addEventListener('focus', () => rail.querySelector('.rail-action').focus());",
      '</script>',
    ].join('\n');
    const focused = (report: Measured) =>
      report.frames.filter((frame) => frame.state === 'focus').map(told);
    const action = { place: '/0/0', element: 'div > span' };
    const moved = [
      // Given to the rail, focus is on its action: the script's work.
      ['focus', 0, true, action],
      // Given to the action, it stays there.
      ['focus', 1, false, action],
    ];
    const live = await measureOf(
      session,
      writePage(join(dir, 'moved.html'), css, `${root}\n${script}`),
    );
    assert.deepEqual(focused(live), moved);
    // A page with no script keeps focus on the rail; with the state a run kept, it reads as the
    // page whose script moved it.
    const still = writePage(join(dir, 'still.html'), css, root);
    assert.deepEqual(focused(await measureOf(session, still)), [
      ['focus', 0, false, { place: '/0', element: 'div' }],
      ['focus', 1, false, action],
    ]);
    const kept = [
      { state: 'focus' as const, control: 0, html: rail(' data-kv-focus=""'), width: 1280 },
    ];
    assert.deepEqual(focused(await measureOf(session, still, kept)), moved);
  });
});

test('a fixed root stands in the page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.top-bar { height: 64px; padding: 20px 24px; box-sizing: border-box; }',
      '.top-bar { background: #20304a; color: #ffffff; font: 16px/24px Arial, sans-serif; }',
    ].join('\n');
    const bar = '<header class="top-bar">Inbox</header>';
    const fixed = [
      css,
      '.top-bar { position: fixed; top: 0; left: 0; right: 0; }',
      '.bar-host { display: contents; }',
    ].join('\n');
    const copy = writePage(
      join(dir, 'copy.html'),
      `${css}\n.top-bar { position: relative; }`,
      `<div id="root">${bar}</div>`,
    );
    const originals = [
      writePage(join(dir, 'original.html'), fixed, `<div id="root">${bar}</div>`),
      // A component's host with no box of its own: the bar under it is the example's root.
      writePage(
        join(dir, 'hosted.html'),
        fixed,
        `<div id="root"><div class="bar-host">${bar}</div></div>`,
      ),
      // A host that is an empty inline element: it has no size, and the fixed bar is its child.
      writePage(
        join(dir, 'inline.html'),
        fixed,
        `<div id="root"><span class="bar-inline">${bar}</span></div>`,
      ),
    ];
    const header = async (page: string) =>
      (await measureOf(session, page)).frames[0]?.facts.nodes.find((node) => node.tag === 'header');
    const mine = await header(copy);
    assert.deepEqual([mine?.box, mine?.placed], [[16, 16, 1248, 64], 'flow']);
    for (const page of originals) {
      const theirs = await header(page);
      // In the page as the copy stands, not across the window at its top.
      assert.deepEqual([theirs?.box, theirs?.placed], [mine?.box, 'flow'], page);
    }
  });
});

test('text on a layer draws like text in the page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.note { display: inline-block; padding: 4px; color: #1d2433; }',
      '.note { font: 15px/22px Arial, sans-serif; }',
    ].join('\n');
    const root =
      '<div id="root"><div class="note">Seven pages were measured and shot again.</div></div>';
    const plain = await measureOf(session, writePage(join(dir, 'plain.html'), css, root));
    const layered = await measureOf(
      session,
      writePage(join(dir, 'layer.html'), `${css}\n.note { will-change: transform; }`, root),
    );
    const score = lookScore(plain.pixels, quiet(plain.pixels, layered.pixels, ORIGINAL_NOISE));
    assert.equal(score.score, 100, JSON.stringify(score));
  });
});

test('an element clipped to nothing is no part of the picture', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.card { display: block; width: 240px; background: #e8e6ee; border-radius: 16px; }',
      '.inside { padding: 16px; font: 14px/20px Arial, sans-serif; color: #1d2433; }',
      // A focus trap's anchor at the card's edge: one pixel, one pixel above it, clipped away.
      '.hidden { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; }',
      '.by-clip { clip: rect(0 0 0 0); }',
      '.by-path { clip-path: inset(50%); }',
    ].join('\n');
    const card = (anchor: string) =>
      `<div id="root"><div class="card">${anchor}<div class="inside">Pick a date</div></div></div>`;
    const plain = await measureOf(session, writePage(join(dir, 'plain.html'), css, card('')));
    for (const kind of ['by-clip', 'by-path']) {
      const anchored = await measureOf(
        session,
        writePage(join(dir, `${kind}.html`), css, card(`<div class="hidden ${kind}"></div>`)),
      );
      const score = lookScore(plain.pixels, quiet(plain.pixels, anchored.pixels, ORIGINAL_NOISE));
      assert.equal(score.score, 100, `${kind}: ${JSON.stringify(score)}`);
    }
  });
});

// Failed as empty: the picture was the hidden mark's, and by the end of the walk the note was gone.
test('a note beside the hidden mark it is placed by is pictured, though a press closes it', async (t) => {
  await inSession(t, async (session) => {
    const body = [
      '<div id="root"><span style="display: none"></span><button type="button">Close</button></div>',
      '<script>',
      'const note = document.querySelector("button");',
      'note.addEventListener("pointerdown", () => { note.hidden = true; });',
      '</script>',
    ].join('\n');
    const css = 'button { position: absolute; }';
    const page = writePage(join(tempDir('kitvas-measure-'), 'note.html'), css, body);
    assert.ok((await measureOf(session, page)).pixels.width > 0);
  });
});

// Failed while focus came right after the blur: the close a frame later hid the panel the focus had
// opened, and the focus frame read it closed.
test("focus is given once the blur's close is done: the focus frame reads the panel open", async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const script = [
      '<script>',
      'const field = document.querySelector("input");',
      'const panel = document.querySelector(".pick");',
      'let open = false;',
      'field.addEventListener("focus", () => { open = true; panel.hidden = false; });',
      'field.addEventListener("blur", () => {',
      '  panel.hidden = true;',
      '  requestAnimationFrame(() => { if (open) { open = false; panel.hidden = true; } });',
      '});',
      '</script>',
    ].join('\n');
    const body = `<div id="root"><input type="text"><div class="pick" hidden>Pick</div></div>${script}`;
    const report = await measureOf(
      session,
      writePage(join(dir, 'race.html'), '.pick { padding: 4px; }', body),
    );
    const nodes = (state: string) =>
      report.frames.find((frame) => frame.state === state)?.facts.nodes.length;
    const rest = nodes('rest') ?? 0;
    assert.ok((nodes('focus') ?? 0) > rest, 'the panel stands in the focus frame');
  });
});

test('a page whose example draws nothing where it stands is told apart from a page that could not be read', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const root = '<div id="root"><wd-blank class="wd-blank"><span>Blank</span></wd-blank></div>';
    const empty = '<div id="root"><wd-blank class="wd-blank"></wd-blank></div>';
    const ask = (page: string): Promise<MeasureReport> => {
      assert.ok(session.measure, 'this session measures');
      const shot = page.replace(/\.html$/, '.png');
      return session.measure({ page, search: '', width: 1280, height: 900, shot, controls: 4 });
    };
    // An element of its own tag with nothing in it, and one its sheet hides where it stands.
    const pages = [
      writePage(join(dir, 'empty.html'), '', empty),
      writePage(join(dir, 'shut.html'), 'wd-blank { display: none; }', root),
    ];
    for (const page of pages) {
      const report = await ask(page);
      assert.equal(report.state, 'empty', `${page}: ${JSON.stringify(report)}`);
    }
    // The same element with a box is measured.
    const boxed = writePage(join(dir, 'boxed.html'), 'wd-blank { display: block; }', root);
    assert.equal((await measureOf(session, boxed)).frames[0]?.state, 'rest');
  });
});

// Failed while the measure read the root alone: the element left there drew nothing, so the page
// was told to draw nothing, as a copy whose code moves its panel to the end of the page was.
test('what the code of an example moved out of the root to the end of the page is read in the root', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css =
      '.wd-sheet { display: block; width: 160px; height: 48px; background: #e8e6ee; font: 14px/20px Arial, sans-serif; }';
    const body = [
      '<div id="root"><wd-sheet-host></wd-sheet-host></div>',
      '<script>',
      "const sheet = document.createElement('div');",
      "sheet.className = 'wd-sheet';",
      "sheet.textContent = 'Moved';",
      'document.body.append(sheet);',
      '</script>',
    ].join('\n');
    const report = await measureOf(session, writePage(join(dir, 'moved.html'), css, body));
    const texts = report.frames[0]?.facts.nodes.map((node) => node.text?.characters) ?? [];
    assert.ok(texts.includes('Moved'), `the moved panel is read: ${texts}`);
    assert.deepEqual([report.pixels.width, report.pixels.height], [160, 48]);
  });
});

// Failed while a picture was needed: an element with a width and no height drew "nothing", so a
// layout spacer was never compared.
test('an element with a box in one dimension only is walked and has no picture', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const spacer = (css: string, name: string) =>
      writePage(
        join(dir, `${name}.html`),
        css,
        '<div id="root"><div class="wd-spacer"></div></div>',
      );
    const boxOf = async (page: string) =>
      (await measureOf(session, page)).frames[0]?.facts.nodes.find((node) => node.tag === 'div')
        ?.box;
    const full = await measureOf(session, spacer('.wd-spacer { display: block; }', 'full'));
    assert.deepEqual([full.pixels.width, full.pixels.height], [0, 0]);
    assert.deepEqual(
      await boxOf(spacer('.wd-spacer { display: block; }', 'full')),
      [16, 16, 1248, 0],
    );
    const fixed = '.wd-spacer { display: block; width: 120px; height: 0; }';
    const wider = '.wd-spacer { display: block; width: 200px; height: 0; }';
    const mine = await boxOf(spacer(fixed, 'mine'));
    const theirs = await boxOf(spacer(wider, 'theirs'));
    assert.deepEqual([mine?.[2], theirs?.[2]], [120, 200]);
  });
});

// Failed while the count of the root's children came before the moved elements stood back: a root
// the code emptied was told to be a page that rendered nothing.
test('an element the code moved out of an empty root stands back before the root is judged empty', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.wd-sheet { display: block; width: 160px; height: 48px; background: #e8e6ee; font: 14px/20px Arial, sans-serif; }',
      '.wd-frame { display: block; padding: 8px; }',
    ].join('\n');
    const scripts = {
      one: [
        "const sheet = document.createElement('div');",
        "sheet.className = 'wd-sheet';",
        "sheet.textContent = 'Moved';",
        'document.body.append(sheet);',
      ],
      wrapped: [
        "const frame = document.createElement('div');",
        "frame.className = 'wd-frame';",
        'frame.innerHTML = \'<div class="wd-sheet">Moved</div>\';',
        'document.body.append(frame);',
      ],
    };
    for (const [name, script] of Object.entries(scripts)) {
      const body = ['<div id="root"></div>', '<script>', ...script, '</script>'].join('\n');
      const report = await measureOf(session, writePage(join(dir, `${name}.html`), css, body));
      const texts = report.frames[0]?.facts.nodes.map((node) => node.text?.characters) ?? [];
      assert.ok(texts.includes('Moved'), `${name}: the moved element is read: ${texts}`);
    }
  });
});

// Failed while each fixed root was stood: the frame a script had put around the step stayed behind.
test('a fixed root beside another keeps its fixed place, where the other stands around it', async (t) => {
  await inSession(t, async (session) => {
    const css = [
      '.wd-frame, .wd-step { top: 120px; left: 40px; width: 200px; height: 48px; }',
      '.wd-frame { position: absolute; background: #e8e6ee; }',
      '.wd-step { position: fixed; font: 14px/20px Arial, sans-serif; }',
    ].join('\n');
    const body = '<div id="root"><div class="wd-frame"></div><div class="wd-step">Step</div></div>';
    const page = writePage(join(tempDir('kitvas-measure-'), 'step.html'), css, body);
    const { nodes } = (await measureOf(session, page)).frames[0]?.facts ?? { nodes: [] };
    const step = nodes.find((node) => node.text?.characters === 'Step');
    assert.deepEqual(step?.box, [40, 120, 200, 48]);
  });
});

// Failed while a fixed root with nothing in flow was stood in the page: its height came from an
// auto-height parent, so it had no area and the page was told to draw nothing.
test('a fixed root with nothing in flow keeps its fixed place', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const css = [
      '.wd-backdrop { position: fixed; inset: 0; width: 100%; height: 100%; background: #20304a; }',
      '.wd-host { display: contents; }',
    ].join('\n');
    const bodies = {
      direct: '<div id="root"><div class="wd-backdrop"></div></div>',
      hosted: '<div id="root"><div class="wd-host"><div class="wd-backdrop"></div></div></div>',
    };
    for (const [name, body] of Object.entries(bodies)) {
      const report = await measureOf(session, writePage(join(dir, `${name}.html`), css, body));
      assert.deepEqual([report.pixels.width, report.pixels.height], [1280, 900], name);
    }
  });
});

// Failed while the roots and the moved elements stood once, before the rest read: what the code
// moved to the page later was missing from every state's read.
const MOVED_CSS =
  '.wd-sheet { display: block; width: 160px; height: 48px; background: #e8e6ee; font: 14px/20px Arial, sans-serif; }';

async function measureMovedLater(
  t: TestContext,
  script: string,
  frameStates: string[],
): Promise<void> {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const body = [
      '<div id="root"><div class="wd-sheet" tabindex="0">Moved</div></div>',
      `<script>${script}</script>`,
    ].join('\n');
    const report = await measureOf(session, writePage(join(dir, 'later.html'), MOVED_CSS, body));
    const frames = report.frames.filter((frame) => frameStates.includes(frame.state));
    assert.ok(frames.length > 0, 'a state is read');
    for (const frame of frames) {
      const texts = frame.facts.nodes.map((node) => node.text?.characters);
      assert.ok(texts.includes('Moved'), `${frame.state} reads the moved element: ${texts}`);
    }
  });
}

test('an element the code moves to the page on a timer after rest is read in the root', async (t) => {
  await measureMovedLater(
    t,
    "document.addEventListener('mousemove', () => setTimeout(() => document.body.append(document.querySelector('.wd-sheet')), 100), { once: true });",
    ['focus'],
  );
});

test('an element the code moves to the page when a control gains focus is read in the root', async (t) => {
  await measureMovedLater(
    t,
    "const sheet = document.querySelector('.wd-sheet'); sheet.addEventListener('focus', () => setTimeout(() => document.body.append(sheet), 0));",
    ['focus'],
  );
});

test('an element its source draws in a table part stands there on the original page', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    const { examples } = componentOf(describeIr(irOf([TINY_BODY]), noValues), 'TinyBody');
    const markup = examples.find((one) => one.title === 'tag: tbody')?.original;
    assert.ok(markup, 'the example in a table body has its original');
    const css = [...TINY_BODY.styles, 'td { height: 20px; background: rgb(200, 220, 240); }'];
    const page = join(dir, 'body.html');
    writeFileSync(
      page,
      originalPage({
        markup,
        styles: [{ css: css.join('\n'), scope: undefined }],
        base: `${pathToFileURL(dir).href}/`,
        frame: '',
        shell: undefined,
      }),
    );
    const nodes = (await measureOf(session, page)).frames[0]?.facts.nodes ?? [];
    const cell = nodes.find((node) => node.tag === 'td');
    const label = nodes.find((node) => node.tag === 'span');
    assert.ok(cell && label, `the cell and the label are drawn: ${nodes.map((node) => node.tag)}`);
    // After the parent's row inside the body, never moved out before the table.
    const [, top = 0] = label.box;
    const [, cellTop = 0, , cellHeight = 0] = cell.box;
    assert.ok(top >= cellTop + cellHeight, `label at ${label.box}, cell at ${cell.box}`);
  });
});

test('an element a package drew in a table part stands there on its original page, and in a state its run kept', async (t) => {
  await inSession(t, async (session) => {
    const dir = tempDir('kitvas-measure-');
    // The markup a page gives of its own elements: the label inside the body, after its row.
    const drawn = (mark: string) =>
      `<table><tbody><tr><td><button type="button" class="knob"${mark}>Pick</button></td></tr><span class="from">From</span></tbody></table>`;
    const page = join(dir, 'drawn.html');
    writeFileSync(
      page,
      originalPage({
        markup: keptInPlace(drawn('')),
        styles: [{ css: '.knob, .from { font: 14px/20px Arial, sans-serif; }', scope: undefined }],
        base: `${pathToFileURL(dir).href}/`,
        frame: '',
        shell: undefined,
      }),
    );
    const kept = keptInPlace(drawn(' data-kv-focus=""'));
    const report = await measureOf(session, page, [
      { state: 'focus', control: 0, html: kept, width: 1280 },
    ]);
    // The table is the root's first element in every state: no label moved out before it.
    const knob = { place: '/0/0/0/0/0', element: 'table > tbody > tr > td > button' };
    assert.deepEqual(report.frames.map(told), [
      ['rest', -1, false, null],
      ['hover', 0, false, null],
      ['active', 0, false, knob],
      ['focus', 0, true, knob],
    ]);
    for (const frame of report.frames) {
      const texts = frame.facts.nodes.map((node) => node.text?.characters);
      assert.ok(texts.includes('From'), `${frame.state}: the label is drawn: ${texts}`);
    }
  });
});
