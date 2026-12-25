// The Angular front end's reading of what a service of the package must be given to draw a
// component: an empty list, where its one method that answers with the component takes a list (its
// class declares that method, or an interface of the same name); and
// beside the component handed in the field of an object, the member the service's code compares to
// pick this shell over another. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

/** A service's class, whose code is `members`, with its declaration. */
const injectable = (type: string, members: string[]): string =>
  [
    `class ${type} {`,
    ...members.map((one) => `  ${one}`),
    '  static ɵprov = i0.ɵɵngDeclareInjectable({',
    '    minVersion: "12.0.0",',
    '    version: "22.0.0",',
    '    ngImport: i0,',
    `    type: ${type},`,
    '    providedIn: "root"',
    '  });',
    '}',
  ].join('\n');

const NAMES = [
  'TinyAlbum',
  'TinyAlbums',
  'TinyAskShell',
  'TinyShell',
  'TinyShow',
  'TinyShows',
  'TinyWindows',
];

/**
 * A slide show a service draws from the pictures it is given, an album a service draws so whose
 * method an interface of the service's name declares, and two shells of a window, one of which the
 * service picks when it is asked a question.
 */
const SERVED = packageWith(
  '@tiny/served',
  'tiny-served',
  [
    "import * as i0 from '@angular/core';",
    declaration('class TinyShow', 'Component', drawn('wd-show', '<i class="wd-show__in"></i>')),
    declaration('class TinyShell', 'Component', drawn('wd-shell', '<b class="wd-shell__in"></b>')),
    declaration('class TinyAskShell', 'Component', drawn('wd-ask-shell', '<u class="wd-ask"></u>')),
    declaration('class TinyAlbum', 'Component', drawn('wd-album', '<i class="wd-album__in"></i>')),
    injectable('TinyShows', ['show(pictures) {', '  return this._attach(pictures);', '}']),
    injectable('TinyAlbums', ['show(pictures) {', '  return this._attach(pictures);', '}']),
    injectable('TinyWindows', [
      'open(options) {',
      '  const Shell = options.kind === "ask" ? TinyAskShell : TinyShell;',
      '  return this._attach(Shell, options);',
      '}',
    ]),
  ],
  NAMES,
  typesOf(
    [
      'interface TinyPicture {',
      '    src: string;',
      '}',
      ...declared('TinyShow', [], 'cmp', 'wd-show'),
      ...declared('TinyBaseShell', [], 'cmp', 'wd-base-shell'),
      ...declared('TinyShell extends TinyBaseShell', [], 'cmp', 'wd-shell'),
      ...declared('TinyAskShell extends TinyBaseShell', [], 'cmp', 'wd-ask-shell'),
      'declare class TinyShowRef {',
      '    show: TinyShow;',
      '}',
      ...declared('TinyAlbum', [], 'cmp', 'wd-album'),
      'declare class TinyAlbumRef {',
      '    album: TinyAlbum;',
      '}',
      'interface TinyAlbums {',
      '    show(pictures: TinyPicture[]): TinyAlbumRef;',
      '}',
      'declare class TinyAlbums {',
      '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyAlbums>;',
      '}',
      'declare class TinyWindowRef<T> {',
      '    shell: TinyBaseShell;',
      '}',
      'declare class TinyWindowOptions<T> {',
      '    kind?: "ask" | "plain";',
      '    body?: string | Type<T>;',
      '}',
      'declare class TinyShows {',
      '    show(pictures: TinyPicture[], delay?: number): TinyShowRef;',
      '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyShows>;',
      '}',
      'declare class TinyWindows {',
      '    open<T>(options: TinyWindowOptions<T>): TinyWindowRef<T>;',
      '    static ɵprov: i0.ɵɵInjectableDeclaration<TinyWindows>;',
      '}',
    ],
    NAMES,
  ),
);

const IR = irOfPackage(SERVED);

test('a component a service draws from a list is drawn from an empty one', () => {
  // Failed while a method had to take a text or a component: the show stood alone, where the
  // framework finds no provider of what the service gives it.
  assert.deepEqual(componentIn(IR, 'TinyShow').stand.service, {
    name: 'TinyShows',
    from: '@tiny/served',
    method: 'show',
    gives: 'list',
  });
});

test('a service whose method an interface of its name declares draws the component that method answers with', () => {
  // Failed while the class's body alone was read: the album stood alone, with nothing to provide
  // what its service gives it.
  assert.deepEqual(componentIn(IR, 'TinyAlbum').stand.service, {
    name: 'TinyAlbums',
    from: '@tiny/served',
    method: 'show',
    gives: 'list',
  });
});

test('a service that picks between components by a member of what it is given is given the text that picks this one', () => {
  const plain = {
    name: 'TinyWindows',
    from: '@tiny/served',
    method: 'open',
    gives: 'content',
    member: 'body',
  };
  // Failed while the object held the component alone: the service drew the other shell.
  assert.deepEqual(componentIn(IR, 'TinyAskShell').stand.service, {
    ...plain,
    set: { kind: 'ask' },
  });
  assert.deepEqual(componentIn(IR, 'TinyShell').stand.service, plain);
});
