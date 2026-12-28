// An invented published package whose components are drawn open at mount, for the reference run. A
// bubble moves its panel to the end of the page as its view starts, and its method `fill` draws one
// more element in that panel. A confirm wraps a bubble, its text projected into the panel, and its
// method `retext` changes only that text: it draws no new element. A tray draws its body at the end
// of the page as its view starts, and a mask in it once opened; a card draws its body there as it is
// opened, and its code lays a mask and an unseen veil beside it. A box draws a label there when its
// button is clicked, or as it starts.
// Built as `tiny-package.ts` builds its package: the framework's own declarations, the framework
// linked from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const BUBBLES = '@tiny/bubbles';

/** The package's entry points, as the compiler lists them. */
export const BUBBLES_ENTRIES = [`${BUBBLES}/popups`];

/** The declaration of a component whose view keeps a template named `body`, which it draws itself. */
const keeps = (name: string, version: string, [selector, template, more]: string[]): string => `
  body;
  place = inject(ViewContainerRef);
  view = inject(ChangeDetectorRef);
  // At the end of the page, in \`pane\`.
  draw(pane = document.body) {
    pane.append(...this.place.createEmbeddedView(this.body).rootNodes);
    this.view.markForCheck();
  }
  ${factory(name, version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${selector}',
    viewQueries: [{ propertyName: 'body', first: true, predicate: ['body'], descendants: true, static: true }],
    ${more}
    ngImport: i0,
    template: '${template}',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });`;

/** The one module: the bubble and the confirm that wraps it, the tray, the card, the box and its label. */
const popups = (version: string): string => `import * as i0 from '@angular/core';
import { ChangeDetectorRef, ElementRef, inject, ViewContainerRef } from '@angular/core';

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

class TinyTray {
  shown = false;
  ngAfterViewInit() {
    this.draw();
  }
  open() {
    this.shown = true;
    this.view.markForCheck();
  }
  ${keeps('TinyTray', version, ['wd-tray', '<ng-template #body><div class="wd-tray__body">@if (shown) {<i class="wd-tray__mask"></i>}Tools</div></ng-template>', ''])}
}

/** Three layers in one element, a transparent one, a mask and a pane: the pane. */
const layers = (into) => {
  const [veil, mask, pane] = ['veil', 'mask', 'pane'].map((name) => {
    const layer = into.appendChild(document.createElement('div'));
    layer.className = 'wd-card__' + name;
    layer.style.cssText = name === 'pane' ? '' : 'position: fixed; inset: 0;';
    return layer;
  });
  mask.style.backgroundColor = 'rgba(0, 0, 0, 0.45)';
  return pane;
};

class TinyCard {
  open() {
    this.draw(layers(document.body));
  }
  ${keeps('TinyCard', version, ['wd-card', '<ng-template #body><div class="wd-card__body">Card</div></ng-template>', ''])}
}

class TinySheet {
  open() {
    const stand = document.body.appendChild(document.createElement('div'));
    stand.className = 'wd-sheet__stand';
    this.draw(layers(stand));
  }
  ${keeps('TinySheet', version, ['wd-sheet', '<ng-template #body><div class="wd-sheet__body">Sheet</div></ng-template>', ''])}
}

class TinyLabel {
  ${factory('TinyLabel', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyLabel,
    isStandalone: true,
    selector: 'wd-label',
    ngImport: i0,
    template: '<ng-content></ng-content>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyBox {
  start = false;
  ngAfterViewInit() {
    if (this.start) this.draw();
  }
  ${keeps('TinyBox', version, ['wd-box', '<button type="button" (click)="draw()">Open</button><ng-template #body><wd-label>Inside</wd-label></ng-template>', "inputs: { start: 'start' }, dependencies: [{ kind: 'component', type: TinyLabel, selector: 'wd-label' }],"])}
}

export { TinyBox, TinyBubble, TinyCard, TinyConfirm, TinyLabel, TinySheet, TinyTray };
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
