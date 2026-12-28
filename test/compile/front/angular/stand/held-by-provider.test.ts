// The Angular front end's reading of a part whose own view draws nothing (an empty template, or a
// directive) and that takes as optional a token a component of the package gives: what it reads of
// where it stands is all it shows, so it may be held (`holder`) by the first component that takes
// content and gives the first such token it takes, and its example's mount holds it there for the
// run to use when alone it draws nothing. One that draws its content, or whose token only a
// directive gives, is held by nothing. One whose view writes a part that cannot stand without what
// only a directive gives may be held by that directive. The packages are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent } from '../../../../../src/compile/domain/ir.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';

/** A component of its own tag that draws its content and gives `token` as itself. */
const giver = (type: string, tag: string, token: string, members: string[] = []): string =>
  declaration(
    `class ${type}`,
    'Component',
    [
      ...drawn(tag, `<div class="${tag}__body"><ng-content></ng-content></div>`),
      `providers: [{ provide: ${token}, useExisting: ${type} }]`,
    ],
    members,
  );

/**
 * A frame and a drawer that is open at rest, each giving its token; a shade with an empty view that
 * shows by what it reads of the drawer, then of the frame; a dock and a grip, a directive that
 * toggles the dock it may stand in; a note that draws its content; a knob, a directive giving a
 * token, and a dot with an empty view that reads it.
 */
const PANELS = packageOf(
  '@tiny/panels',
  [
    "import * as i0 from '@tiny/core';",
    "import { computed, inject, InjectionToken, model } from '@tiny/core';",
    "const TINY_FRAME = new InjectionToken('TinyFrame');",
    "const TINY_DRAWER = new InjectionToken('TinyDrawer');",
    "const TINY_DOCK = new InjectionToken('TinyDock');",
    "const TINY_KNOB = new InjectionToken('TinyKnob');",
    giver('TinyFrame', 'wd-frame', 'TINY_FRAME'),
    giver('TinyDrawer', 'wd-drawer', 'TINY_DRAWER', ['open = model(true);']),
    declaration(
      'class TinyShade',
      'Component',
      [...drawn('wd-shade', ''), 'host: { classAttribute: "wd-shade" }'],
      [
        'drawer = inject(TINY_DRAWER, { optional: true });',
        'frame = inject(TINY_FRAME, { optional: true });',
        'shown = computed(() => this.drawer?.open() ?? false);',
      ],
    ),
    giver('TinyDock', 'wd-dock', 'TINY_DOCK'),
    declaration(
      'class TinyGrip',
      'Directive',
      ['selector: "[wdGrip]"', 'host: { classAttribute: "wd-grip" }'],
      [
        'dock = inject(TINY_DOCK, { optional: true }) ?? void 0;',
        'toggle() {',
        '  this.dock?.toggle();',
        '}',
      ],
    ),
    declaration(
      'class TinyNote',
      'Component',
      [...drawn('wd-note', '<p class="wd-note__text"><ng-content></ng-content></p>')],
      ['drawer = inject(TINY_DRAWER, { optional: true });'],
    ),
    declaration('class TinyKnob', 'Directive', [
      'selector: "[wdKnob]"',
      'providers: [{ provide: TINY_KNOB, useExisting: TinyKnob }]',
    ]),
    declaration(
      'class TinyDot',
      'Component',
      [...drawn('wd-dot', ''), 'host: { classAttribute: "wd-dot" }'],
      ['knob = inject(TINY_KNOB, { optional: true });'],
    ),
  ],
  [
    'TinyDock',
    'TinyDot',
    'TinyDrawer',
    'TinyFrame',
    'TinyGrip',
    'TinyKnob',
    'TinyNote',
    'TinyShade',
  ],
);

const IR = irOfPackage(PANELS);

const standOf = (name: string): IrComponent['stand'] => componentIn(IR, name).stand;

/** The stand the mount of the example at rest of `name` holds it in, for the run. */
function heldMarkup(name: string): string {
  const found = componentOf(describeIr(IR, noValues), name).examples.find(
    (example) => example.title === 'At rest',
  );
  assert.ok(found, `${name} has an example at rest`);
  return found.mount.held?.markup ?? '';
}

test('a part whose view draws nothing may be held by the component that gives the first optional token it takes', () => {
  // The shade takes the drawer's token first; the frame comes first in the package.
  assert.equal(standOf('TinyShade').inside, null);
  assert.equal(standOf('TinyShade').holder, 'TinyDrawer');
  // A directive draws no view of its own.
  assert.equal(standOf('TinyGrip').inside, null);
  assert.equal(standOf('TinyGrip').holder, 'TinyDock');
});

test('its example is held there for the run, the holder open at rest as it reads it', () => {
  assert.match(
    heldMarkup('TinyShade'),
    /^<wd-drawer\b[^>]*><wd-shade\b[^>]*data-kv-scope="TinyShade"/,
  );
  assert.match(
    heldMarkup('TinyGrip'),
    /^<wd-dock\b[^>]*><div\b[^>]*\bwdGrip\b[^>]*data-kv-scope="TinyGrip"/,
  );
});

test('one that draws its content, or whose token only a directive gives, is held by nothing', () => {
  assert.equal(Object.hasOwn(standOf('TinyNote'), 'holder'), false);
  assert.equal(Object.hasOwn(standOf('TinyDot'), 'holder'), false);
});

/**
 * A stretch directive that gives its service; a grip that cannot stand without it; grips, a bar and
 * a rail that write a grip: the rail on the directive itself, the bar in the view of a window.
 */
const STRETCH = irOfPackage(
  packageOf(
    '@tiny/stretch',
    [
      "import * as i0 from '@tiny/core';",
      'class TinyPull {',
      '  static ɵprov = i0.ɵɵngDeclareInjectable({ ngImport: i0, type: TinyPull });',
      '}',
      declaration('class TinyStretch', 'Directive', [
        'selector: "[wdStretch]"',
        'providers: [TinyPull]',
      ]),
      declaration('class TinyHandle', 'Component', drawn('wd-handle', '<i>grip</i>'), [
        'pull = inject(TinyPull);',
      ]),
      declaration('class TinyHandles', 'Component', drawn('wd-handles', '<wd-handle></wd-handle>')),
      declaration(
        'class TinyRail',
        'Component',
        drawn('wd-rail', '<div wdStretch><wd-handle></wd-handle></div>'),
      ),
      declaration('class TinyBar', 'Component', drawn('wd-bar', '<wd-handle></wd-handle>')),
      declaration('class TinyWindow', 'Component', drawn('wd-window', '<wd-bar></wd-bar>')),
    ],
    ['TinyBar', 'TinyHandle', 'TinyHandles', 'TinyPull', 'TinyRail', 'TinyStretch', 'TinyWindow'],
  ),
);

test('one whose view writes a part that cannot stand without what a directive gives may be held by that directive', () => {
  const handles = componentIn(STRETCH, 'TinyHandles').stand;
  // Failed while only what the class itself takes counted: the framework found no provider for the
  // handle its view writes.
  assert.equal(handles.holder, 'TinyStretch');
  assert.equal(handles.inside, null);
  const [atRest] = componentOf(describeIr(STRETCH, noValues), 'TinyHandles').examples;
  assert.match(
    atRest?.mount.held?.markup ?? '',
    /^<div wdStretch><wd-handles data-kv-scope="TinyHandles">/,
  );
  // One whose view writes the directive too, or that another's view writes, needs none around it.
  for (const name of ['TinyRail', 'TinyBar'])
    assert.equal(Object.hasOwn(componentIn(STRETCH, name).stand, 'holder'), false);
});
