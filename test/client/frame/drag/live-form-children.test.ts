// The editor's readers on a form with a field named `children`: there the field answers
// `form.children`, which only a real browser does. Needs Chrome, Edge or Chromium; skips when
// none starts.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { FrameEntry } from '../../../../client/channel/structure-protocol.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import {
  closeBrowser,
  openBrowser,
  withFixture,
} from '../../../checks/adapters/facts/fixture-page.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';

type Drag = Pick<typeof import('../../../../client/frame/drag/slots/slot-read.ts'), 'slotAt'> &
  Pick<typeof import('../../../../client/frame/drag/handles/measure.ts'), 'readSpots'> &
  Pick<typeof import('../../../../client/frame/drag/motion/preview.ts'), 'showDrop'>;

before(openBrowser);
after(closeBrowser);

/** The three readers as one script of the page, under `drag`. */
async function editorScript(): Promise<string> {
  const { build } = await loadDep<typeof import('esbuild')>('esbuild', [PLUGIN_ROOT]);
  const contents = ['slots/slot-read', 'handles/measure', 'motion/preview']
    .map((file) => `export * from './client/frame/drag/${file}.ts';`)
    .join('\n');
  const { outputFiles } = await build({
    stdin: { contents, resolveDir: PLUGIN_ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'drag',
    platform: 'browser',
    target: 'es2022',
  });
  return outputFiles[0]?.text ?? '';
}

const entry = (id: string): FrameEntry => ({
  id,
  movable: true,
  lists: [],
  item: false,
  accepts: id === 'form',
  mixed: false,
  interactive: false,
  root: null,
  returned: false,
});

const FIELDS = [
  '<input type="number" name="children">',
  '<select name="children"><option>0</option></select>',
];

for (const field of FIELDS) {
  // Failed with "element.children is not iterable" on the input, and read options for the form's
  // children with the select: no slot, no gap handle and no glide.
  test(`a form is dropped into, measured and moved in, with ${field}`, {
    timeout: 120_000,
  }, async (t) => {
    const script = await editorScript();
    const read = await withFixture('reveal.html', async (page) => {
      await page.setContent(
        `<form data-ks="form" style="display:flex;flex-direction:column;gap:8px;padding:16px">
          ${field}<p data-ks="a">Adults</p><p data-ks="b">Rooms</p>
        </form>`,
      );
      await page.addScriptTag({ content: script });
      return page.evaluate((entries) => {
        const { slotAt, readSpots, showDrop } = (window as unknown as { drag: Drag }).drag;
        const form = document.querySelector('form');
        const [a, b] = document.querySelectorAll('p');
        if (!form || !a || !b) throw new Error('no form');
        const box = form.getBoundingClientRect();
        const slot = slotAt(
          document,
          { x: box.left + 8, y: box.top + 8 },
          { kind: 'insert', label: 'New' },
          new Map(entries.map((one) => [one.id, one])),
        );
        const gaps = readSpots(form, 1).filter((spot) => spot.kind === 'gap').length;
        showDrop([b], form, 'first');
        return {
          slot: slot && [slot.anchor, slot.place],
          gaps,
          glides: a.getAnimations().length,
        };
      }, ['form', 'a', 'b'].map(entry));
    });
    if (read === undefined) return t.skip(NO_BROWSER);
    assert.deepEqual(read, { slot: ['form', 'first'], gaps: 2, glides: 1 });
  });
}
