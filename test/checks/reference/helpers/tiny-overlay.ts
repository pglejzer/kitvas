// An invented published package whose components draw only when opened, for the reference run:
// each draws its template's one part in a pane of its own when its trigger opens it, and its own
// sheet hides its element, so the part shows only where the trigger puts it. A menu's trigger opens
// it on a click, in a pane at the end of the page; a clock's field on focus, in a pane right after
// the field, inside the example; a tip's trigger only on a double click, which no press gives.
// Built as `tiny-package.ts` builds its package: the framework's own declarations, the framework
// linked from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const PANELS = '@tiny/panels';

/** The package's entry points, as the compiler lists them. */
export const PANELS_ENTRIES = [`${PANELS}/menu`];

/**
 * A component of `tag` whose template is one part, `part`, it draws only when opened; its sheet
 * hides its own element.
 */
const opened = (
  name: string,
  tag: string,
  part: string,
  version: string,
): string => `class ${name} {
  opened = false;
  parts;
  ${factory(name, version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${tag}',
    host: { classAttribute: '${tag}' },
    viewQueries: [{ propertyName: 'parts', first: true, predicate: TemplateRef, descendants: true }],
    ngImport: i0,
    template: '<ng-template>${part}</ng-template>',
    isInline: true,
    styles: ['${tag} { display: none; }'],
    encapsulation: i0.ViewEncapsulation.None,
  });
}`;

/**
 * A directive of `selector` whose input `input` takes the component, opened on `event`: it draws
 * the pane at the end of the page, or right after its own element when `beside`.
 */
const trigger = (
  name: string,
  selector: string,
  input: [string, string],
  [event, beside]: [string, boolean],
  version: string,
): string => `class ${name} {
  ${input[1]} = null;
  app = inject(ApplicationRef);
  injector = inject(Injector);
  element = inject(ElementRef);
  open() {
    drawInPane(this.${input[1]}, this.app, this.injector, ${beside ? 'this.element.nativeElement' : 'null'});
  }
  ${factory(name, version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${selector}',
    inputs: { ${input[1]}: ['${input[0]}', '${input[1]}'] },
    host: { listeners: { ${event}: 'open()' } },
    ngImport: i0,
  });
}`;

/** The one module: the three components and their triggers. */
const menu = (version: string): string => `import * as i0 from '@angular/core';
import { ApplicationRef, ElementRef, Injector, TemplateRef, inject } from '@angular/core';

/**
 * Draws the part of the owner's template in a pane of its own: right after the element beside, or
 * at the end of the page when there is none.
 */
function drawInPane(owner, app, injector, beside) {
  const view = owner.parts.createEmbeddedView({}, injector);
  app.attachView(view);
  view.detectChanges();
  const pane = document.createElement('div');
  pane.className = 'wd-overlay';
  for (const node of view.rootNodes) pane.appendChild(node);
  if (beside === null) document.body.appendChild(pane);
  else beside.after(pane);
  owner.opened = true;
}

${opened('TinyMenu', 'wd-menu', '<div class="wd-menu__panel" role="menu"><ng-content></ng-content></div>', version)}

${trigger('TinyMenuTrigger', '[wdMenuFor]', ['wdMenuFor', 'menu'], ['click', false], version)}

${opened('TinyClock', 'wd-clock', '<div class="wd-clock__face">12:00</div>', version)}

${trigger('TinyClockField', 'input[wdClockFor]', ['wdClockFor', 'clock'], ['focus', true], version)}

${opened('TinyTip', 'wd-tip', '<div class="wd-tip__bubble"><ng-content></ng-content></div>', version)}

${trigger('TinyTipTrigger', '[wdTipFor]', ['wdTipFor', 'tip'], ['dblclick', false], version)}

export { TinyClock, TinyClockField, TinyMenu, TinyMenuTrigger, TinyTip, TinyTipTrigger };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${PANELS}`;
  const version = frameworkVersion();
  const manifest = {
    name: PANELS,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './menu': { default: './fesm2022/menu.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/menu.mjs`]: menu(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const overlayProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
