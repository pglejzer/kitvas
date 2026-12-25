// The display an original's page is read for: that of a component's own element, whose tag the app may
// leave in line where a copy draws a block. What its code opened above the page carries the mark too,
// and is no element of the component's; the run's walk keeps it open. Needs Chrome, Edge or Chromium; the test skips when none
// starts.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { EXAMPLE_MARK, OPENED_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { inSession, measureOf, writePage } from '../../helpers/checks/live-measure.ts';
import { tempDir } from '../../helpers/tmp.ts';

// Failed while the layer a dialog's code opened was read as the dialog's own element: the copy's page
// has the code's own holder at its place, whose display is another, though both draw the same.
test('the display of a layer opened above the page is not read, that of a component is', async (t) => {
  await inSession(t, async (session) => {
    const css =
      '.wd-layer { display: flex; } .wd-panel { width: 120px; height: 40px; background: #e8e6ee; }';
    const hostsOf = async (name: string, open: string): Promise<string[]> => {
      const body = `<div id="root">${open}<div class="wd-panel"></div></div>`;
      const page = writePage(join(tempDir('kitvas-measure-'), `${name}.html`), css, body);
      const [rest] = (await measureOf(session, page)).frames;
      return rest?.hosts.map(({ value }) => value) ?? ['nothing measured'];
    };
    const mark = 'data-kv-scope="WdDialog" class="wd-layer"';
    assert.deepEqual(await hostsOf('own', `<div ${mark}>`), ['flex']);
    assert.deepEqual(
      await hostsOf('layer', `<div ${mark} popover="manual" data-kv-layer="popover 0">`),
      [],
    );
  });
});

// Failed while the walk took such a layer out of the pane its code drew it in and left it shut there,
// as the browser shuts what leaves the page: a run kept its rest as one with no layer above the page.
test('a layer the walk stands in the flow of the page is open there, and where it stood after', async (t) => {
  await inSession(t, async (session) => {
    const report = await session.run?.({
      dir: PLUGIN_ROOT,
      css: [],
      script: [
        `document.body.innerHTML = '<div ${EXAMPLE_MARK}="WdDialog.1"></div><div id="pane"><div id="layer" popover="manual" ${OPENED_MARK}="WdDialog.1"><button>Close</button></div></div>';`,
        "const layer = document.querySelector('#layer');",
        'layer.showPopover();',
        "const shown = () => `${layer.matches(':popover-open') ? 'open' : 'shut'} in ${layer.parentElement.id || 'the page'}`;",
        `const left = [{ key: 'WdDialog.1', within: '[${OPENED_MARK}]' }];`,
        'globalThis.probe = () => ({',
        '  walk: [],',
        '  open: () => left.pop() ?? null,',
        '  again: () => undefined,',
        '  read: shown,',
        "  original: () => 'open in the page',",
        "  end: (states) => [states['WdDialog.1'], shown()],",
        '});',
      ].join('\n'),
      call: 'probe',
      input: null,
      timeoutMs: 20_000,
      walk: { controls: 1, ms: 20_000, windows: [{ width: 1280, height: 900 }] },
    });
    assert.deepEqual(report, { state: 'returned', errors: [], value: [[], 'open in pane'] });
  });
});
