// An invented published package in a temp project, for the reference run: a grid that takes no
// content and draws the template named `head` of what it holds, a mark that takes the grid, and a
// toast that takes a service nothing of the package gives. Built as `tiny-package.ts` builds its
// own: compiled modules that carry the framework's own declarations.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const GRIDS = '@tiny/grids';

/** The package's entry points, as the compiler lists them. */
export const GRIDS_ENTRIES = [`${GRIDS}/grid`];

const grid = (version: string): string => `import * as i0 from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { InjectionToken, contentChild, inject } from '@angular/core';

const TINY_GRID = new InjectionToken('TINY_GRID');

class TinyGrid {
  head = contentChild('head');
  ${factory('TinyGrid', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.2.0',
    version: '${version}',
    type: TinyGrid,
    isStandalone: true,
    selector: 'wd-grid',
    host: { classAttribute: 'wd-grid' },
    providers: [{ provide: TINY_GRID, useExisting: TinyGrid }],
    queries: [
      {
        propertyName: 'head',
        first: true,
        predicate: ['head'],
        descendants: true,
        isSignal: true,
      },
    ],
    ngImport: i0,
    template:
      '<table><thead class="wd-grid__head"><ng-container *ngTemplateOutlet="head()"></ng-container></thead></table>',
    isInline: true,
    dependencies: [
      {
        kind: 'directive',
        type: NgTemplateOutlet,
        selector: '[ngTemplateOutlet]',
        inputs: ['ngTemplateOutletContext', 'ngTemplateOutlet', 'ngTemplateOutletInjector'],
      },
    ],
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinySortMark {
  grid = inject(TINY_GRID);
  ${factory('TinySortMark', version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinySortMark,
    isStandalone: true,
    selector: '[wdSortMark]',
    host: { classAttribute: 'wd-sort-mark' },
    ngImport: i0,
  });
}

class TinyNotices {
  text = 'Saved';
  ${factory('TinyNotices', version, 'Injectable')}
  static ɵprov = i0.ɵɵngDeclareInjectable({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: TinyNotices,
  });
}

class TinyToast {
  notices = inject(TinyNotices);
  ${factory('TinyToast', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyToast,
    isStandalone: true,
    selector: 'wd-toast',
    host: { classAttribute: 'wd-toast' },
    ngImport: i0,
    template: '<p class="wd-toast__text">{{ notices.text }}</p>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

// An icon declared with no selector: the framework names it 'ng-component'.
class TinyIcon {
  ${factory('TinyIcon', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyIcon,
    isStandalone: true,
    selector: 'ng-component',
    ngImport: i0,
    template: '<i class="wd-icon"></i>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TINY_GRID, TinyGrid, TinyIcon, TinyNotices, TinySortMark, TinyToast };
`;

/**
 * A new project with the invented package installed and the framework's packages linked beside it.
 * Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export function gridsProject(): string {
  const version = frameworkVersion();
  const at = `node_modules/${GRIDS}`;
  const manifest = {
    name: GRIDS,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './grid': { default: './fesm2022/grid.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return tempProject([...STARTED, ...BESIDE], {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/grid.mjs`]: grid(version),
  });
}
