// What a person gives a copy whose own element holds the same, in a real page: a handler runs after
// the host's own, a style and an attribute stand as the framework ranks what is written on a tag, and
// an output the view itself sends reaches the class that listens to it and each callback given for
// it. Needs Chrome, Edge or Chromium and skips when none starts. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { pressed } from '../../helpers/pressed.ts';

const KEYS = describeIr(
  irOfPackage(
    packageOf(
      'wd-keys',
      [
        "import * as i0 from '@tiny/core';",
        "import { EventEmitter } from '@tiny/core';",
        declaration(
          'class TinyKey',
          'Component',
          [
            ...drawn('wd-key', '<ng-content></ng-content>'),
            'inputs: { stops: "stops" }',
            'host: { attributes: { "role": "group", "title": "Plain" }, listeners: { "click": "press($event)" }, properties: { "attr.data-pressed": "_pressed", "attr.lang": "_lang()", "style.width": "_width()" } }',
          ],
          [
            'stops = false;',
            '_pressed = 0;',
            '_lang() {',
            "  const lang = 'en';",
            '  return lang;',
            '}',
            '_width() {',
            "  const width = '40px';",
            '  return width;',
            '}',
            'press(event) {',
            '  this._pressed += 1;',
            '  if (this.stops) event.stopImmediatePropagation();',
            '}',
          ],
        ),
        // One stream under two outputs, which its own code hears too.
        declaration(
          'class TinyChip',
          'Component',
          [
            ...drawn(
              'wd-chip',
              '<button class="wd-chip__end" (click)="closed.emit(\'press\')">End</button><b class="wd-chip__said">{{ _said }}</b>',
            ),
            'outputs: { closed: "closed", close: "close" }',
          ],
          [
            'closed = new EventEmitter();',
            'close = this.closed;',
            "_said = 'nothing';",
            'ngOnInit() {',
            '  this.closed.subscribe((how) => {',
            '    this._said = how;',
            '  });',
            '}',
          ],
        ),
      ],
      ['TinyKey', 'TinyChip'],
    ),
  ),
  noValues,
);

const HEARS = 'onClick={(event) => event.currentTarget.setAttribute("data-heard", "yes")}';

test("a person's handler runs beside the host's of the same event, and its style and attributes stand as on a tag", async (t) => {
  const code = `<TinyKey title="Mine" lang="pl" style={{ color: "red", width: "9px" }} ${HEARS}>Key</TinyKey>`;
  const key = await pressed(t, KEYS, 'TinyKey', code, ['wd-key']);
  if (key === undefined) return;
  assert.match(key, /data-pressed="1"/, key);
  // Failed while the host's own handler stood in the place of the one given.
  assert.match(key, /data-heard="yes"/, key);
  // Failed while the host's own style took the whole of the one given.
  assert.match(key, /style="color: red; width: 9px;"/, key);
  // Failed while a plain attribute of the host won over the one given; one it binds wins.
  assert.match(key, /title="Mine"/, key);
  assert.match(key, /role="group"/, key);
  assert.match(key, /lang="en"/, key);
});

test("a host's handler that stops the event at once keeps it from the person's", async (t) => {
  const key = await pressed(t, KEYS, 'TinyKey', `<TinyKey stops ${HEARS}>Key</TinyKey>`, [
    'wd-key',
  ]);
  if (key === undefined) return;
  assert.match(key, /data-pressed="1"/, key);
  assert.doesNotMatch(key, /data-heard/, key);
});

test('an output the view sends is heard by the class that subscribed and by the callback of each output that is that stream', async (t) => {
  const code =
    '<TinyChip onClosed={(how) => document.body.setAttribute("data-closed", how)} onClose={(how) => document.body.setAttribute("data-close", how)} /><i className="wd-heard" onClick={(event) => { event.currentTarget.textContent = document.body.dataset.closed + " " + document.body.dataset.close; }} />';
  const chip = await pressed(t, KEYS, 'TinyChip', code, ['.wd-chip__end', '.wd-heard']);
  if (chip === undefined) return;
  // Failed while the view called the callback alone: the class never heard its own output.
  assert.match(chip, /<b class="wd-chip__said">press<\/b>/, chip);
  // Failed while a stream kept one callback, the last output's.
  assert.match(chip, /<i class="wd-heard">press press<\/i>/, chip);
});
