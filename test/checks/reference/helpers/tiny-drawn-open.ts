// An invented published package whose components are drawn open at mount, for the reference run. A
// bubble moves its panel to the end of the page as its view starts, and its method `fill` draws one
// more element in that panel. A confirm wraps a bubble, its text projected into the panel, and its
// method `retext` changes only that text: it draws no new element.
// Built as `tiny-package.ts` builds its package: the framework's own declarations, the framework
// linked from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const BUBBLES = '@tiny/bubbles';

/** The package's entry points, as the compiler lists them. */
export const BUBBLES_ENTRIES = [`${BUBBLES}/popups`];

/** The one module: the bubble and the confirm that wraps it. */
const popups = (version: string): string => `import * as i0 from '@angular/core';
import { ChangeDetectorRef, ElementRef, inject } from '@angular/core';

class TinyBubble {
  filled = false;
  element = inject(ElementRef);
  view = inject(ChangeDetectorRef);
  ngAfterViewInit() {
    // As a package that moves what it shows open to the end of the page.
    document.body.appendChild(this.element.nativeElement.querySelector('.wd-bubble__panel'));
  }
  fill() {
    this.filled = true;
    this.view.detectChanges();
  }
  ${factory('TinyBubble', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyBubble,
    isStandalone: true,
    selector: 'wd-bubble',
    ngImport: i0,
    template: '<div class="wd-bubble__panel"><ng-content></ng-content>@if (filled) {<i class="wd-bubble__icon"></i>}</div>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyConfirm {
  text = 'Maybe?';
  view = inject(ChangeDetectorRef);
  retext() {
    this.text = 'Really?';
    this.view.detectChanges();
  }
  ${factory('TinyConfirm', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyConfirm,
    isStandalone: true,
    selector: 'wd-confirm',
    dependencies: [{ kind: 'component', type: TinyBubble, selector: 'wd-bubble' }],
    ngImport: i0,
    template: '<wd-bubble><span class="wd-confirm__text">{{ text }}</span></wd-bubble>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyBubble, TinyConfirm };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${BUBBLES}`;
  const version = frameworkVersion();
  const manifest = {
    name: BUBBLES,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './popups': { default: './fesm2022/popups.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/popups.mjs`]: popups(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const bubblesProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
