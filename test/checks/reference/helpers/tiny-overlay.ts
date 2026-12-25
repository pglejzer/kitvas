// An invented published package whose components draw only when opened, for the reference run:
// each draws its template's one part in a pane of its own when its trigger opens it, and its own
// sheet hides its element, so the part shows only where the trigger puts it. A menu's trigger opens
// it on a click, in a pane at the end of the page; a clock's field on focus, in a pane right after
// the field, inside the example; a tip's trigger only on a double click, which no press gives; a
// hint's trigger a moment after the pointer came over it, and on no press. A
// list's trigger opens it on a click, in a pane in a layer above the page over a backdrop, both
// closed on a click outside it, and its panel holds two options: the package's own code marks an
// option from a press until it loses focus, writes on it where it lies then and how wide its list
// is, and draws a tip at the start of the page, in a layer of its own, while the pointer is on it.
// A drawer, at rest, is a field whose focus opens its panel and whose blur closes it a frame later.
// A holder's panel, a focusable dialog, holds what its example puts in it: a note, a part with no
// element of the holder's own. A trigger takes what it opened off the page as it ends. A sheet its input shows moves its panel
// to the end of the page as its view starts. A flyout and a notice open in their own element by their
// own method, and close by themselves: the flyout on a resize of the window after it opened, the
// notice on a timer.
// A lock, at rest, takes the page's frame as it starts. A crate draws the template its content is
// on at the end of the page once its own method opens it.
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
 * A component of `tag` that its own method `show` opens in its own element, its panel of two
 * buttons, and that closes itself as `closes` says.
 */
const selfClosing = (
  name: string,
  tag: string,
  closes: string,
  version: string,
): string => `class ${name} {
  element = inject(ElementRef);
  show() {
    const panel = this.element.nativeElement.querySelector('.${tag}__panel');
    panel.hidden = false;
    ${closes}
  }
  ${factory(name, version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${tag}',
    ngImport: i0,
    template: '<div class="${tag}__panel" hidden><button type="button">One</button><button type="button">Two</button></div>',
    isInline: true,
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
  pane = null;
  open() {
    this.pane = drawInPane(this.${input[1]}, this.app, this.injector, ${beside ? 'this.element.nativeElement' : 'null'});
  }
  ngOnDestroy() {
    // As a trigger takes what it opened off the page as it ends.
    this.pane?.remove();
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

/** The one module: the four components and their triggers. */
const menu = (version: string): string => `import * as i0 from '@angular/core';
import { ApplicationRef, ElementRef, Injector, TemplateRef, inject } from '@angular/core';

/**
 * Draws the part of the owner's template in a pane of its own: right after the element beside, or
 * at the end of the page when there is none. Answers the pane.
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
  const list = pane.querySelector('.wd-list__panel');
  if (list !== null) {
    // As a package that draws a list in a layer above the page, which no style takes it out of, at
    // a size of its own, over a backdrop that covers the page; gives focus to what it opened; and
    // closes both on a click outside the list once the click that opened it is done.
    const backdrop = document.createElement('div');
    backdrop.className = 'wd-backdrop';
    backdrop.style.cssText = 'position: fixed; inset: 0;';
    pane.before(backdrop);
    pane.style.width = '160px';
    pane.popover = 'manual';
    pane.showPopover();
    list.querySelector('.wd-list__option')?.focus();
    setTimeout(() =>
      document.addEventListener('click', (event) => {
        if (pane.contains(event.target)) return;
        pane.remove();
        backdrop.remove();
      }),
    );
  }
  // As a package marks an option from a press until it loses focus, and as one that places and
  // sizes what it draws on a press by where the option lies and how wide its list is. And as one
  // that draws a tip of its own at the start of the page, in a layer above it, while the pointer is
  // on an option.
  for (const option of pane.querySelectorAll('.wd-list__option')) {
    option.addEventListener('mouseenter', () => {
      const tip = owner.parts.createEmbeddedView({}, injector);
      app.attachView(tip);
      tip.detectChanges();
      for (const node of tip.rootNodes) {
        node.classList.add('wd-tip');
        node.style.cssText = 'position: fixed; right: 0; bottom: 0;';
        document.body.prepend(node);
      }
      option.addEventListener('mouseleave', () => tip.destroy(), { once: true });
    });
    option.addEventListener('mousedown', () => {
      option.classList.add('wd-list__option--down');
      option.setAttribute('data-wd-top', String(Math.round(option.getBoundingClientRect().top)));
      option.setAttribute('data-wd-width', String(Math.round(list.getBoundingClientRect().width)));
    });
    option.addEventListener('blur', () => {
      option.classList.remove('wd-list__option--down');
      option.removeAttribute('data-wd-top');
      option.removeAttribute('data-wd-width');
    });
  }
  return pane;
}

${opened('TinyMenu', 'wd-menu', '<div class="wd-menu__panel" role="menu"><ng-content></ng-content></div>', version)}

${trigger('TinyMenuTrigger', '[wdMenuFor]', ['wdMenuFor', 'menu'], ['click', false], version)}

${opened('TinyClock', 'wd-clock', '<div class="wd-clock__face">12:00</div>', version)}

${trigger('TinyClockField', 'input[wdClockFor]', ['wdClockFor', 'clock'], ['focus', true], version)}

${opened('TinyTip', 'wd-tip', '<div class="wd-tip__bubble"><ng-content></ng-content></div>', version)}

${trigger('TinyTipTrigger', '[wdTipFor]', ['wdTipFor', 'tip'], ['dblclick', false], version)}

${opened('TinyHint', 'wd-hint', '<div class="wd-hint__bubble"><ng-content></ng-content></div>', version)}

// Opens once the pointer has been over it for a moment, counted in an interval.
${trigger('TinyHintTrigger', '[wdHintFor]', ['wdHintFor', 'hint'], ['mouseenter', false], version).replace('open() {', () => 'open() {\n    const wait = setInterval(() => { clearInterval(wait); this.draw(); }, 150);\n  }\n  draw() {')}

${opened('TinyList', 'wd-list', '<div class="wd-list__panel"><button type="button" class="wd-list__option">One</button><button type="button" class="wd-list__option">Two</button></div>', version)}

${trigger('TinyListTrigger', '[wdListFor]', ['wdListFor', 'list'], ['click', false], version)}

${opened('TinyHolder', 'wd-holder', '<div class="wd-holder__panel" role="dialog" tabindex="-1"><ng-content></ng-content></div>', version)}

${trigger('TinyHolderTrigger', '[wdHolderFor]', ['wdHolderFor', 'holder'], ['click', false], version)}

class TinyCrateContent {
  parts = inject(TemplateRef);
  ${factory('TinyCrateContent', version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyCrateContent,
    isStandalone: true,
    selector: '[wdCrateContent]',
    ngImport: i0,
  });
}

class TinyCrate {
  content;
  app = inject(ApplicationRef);
  injector = inject(Injector);
  open() {
    drawInPane(this.content, this.app, this.injector, null);
  }
  ${factory('TinyCrate', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyCrate,
    isStandalone: true,
    selector: 'wd-crate',
    queries: [{ propertyName: 'content', first: true, predicate: TinyCrateContent, descendants: true }],
    ngImport: i0,
    template: '',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyNote {
  ${factory('TinyNote', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyNote,
    isStandalone: true,
    selector: 'wd-note',
    ngImport: i0,
    template: 'Note',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyDrawer {
  open = false;
  element = inject(ElementRef);
  ngAfterViewInit() {
    // As a package whose field opens its panel on focus and closes it on blur: the blur hides the
    // panel, and the close finishes two frames later by hiding it again whenever it is open, which
    // undoes a focus that came between.
    const root = this.element.nativeElement;
    const field = root.querySelector('input');
    const panel = root.querySelector('.wd-drawer__panel');
    field.addEventListener('focus', () => {
      this.open = true;
      panel.hidden = false;
    });
    field.addEventListener('blur', () => {
      panel.hidden = true;
      // The leave starts a frame on and ends a frame after: later than the next key and focus the
      // walk gives, sooner than the page settles.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!this.open) return;
          this.open = false;
          panel.hidden = true;
        }),
      );
    });
  }
  ${factory('TinyDrawer', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyDrawer,
    isStandalone: true,
    selector: 'wd-drawer',
    ngImport: i0,
    template: '<input type="text"><div class="wd-drawer__panel" hidden>Pick</div>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinySheet {
  shown = false;
  element = inject(ElementRef);
  ngAfterViewInit() {
    // As a package that moves what an input shows to the end of the page.
    if (this.shown) document.body.appendChild(this.element.nativeElement.querySelector('.wd-sheet__panel'));
  }
  ${factory('TinySheet', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinySheet,
    isStandalone: true,
    selector: 'wd-sheet',
    inputs: { shown: 'shown' },
    ngImport: i0,
    template: '<div class="wd-sheet__panel"><ng-content></ng-content></div>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

${selfClosing('TinyFlyout', 'wd-flyout', "requestAnimationFrame(() => window.addEventListener('resize', () => { panel.hidden = true; }, { once: true }));", version)}

${selfClosing('TinyNotice', 'wd-notice', 'setTimeout(() => { panel.hidden = true; }, 400);', version)}

class TinyLock {
  constructor() {
    // As a package whose modal locks the page when it starts and never lets go: a class on the body
    // that takes its padding and its overflow, and a margin on the page itself.
    document.body.classList.add('wd-locked');
    document.documentElement.style.margin = '4px';
  }
  ${factory('TinyLock', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyLock,
    isStandalone: true,
    selector: 'wd-lock',
    ngImport: i0,
    template: 'Locked',
    isInline: true,
    styles: ['.wd-locked { padding-right: 0; overflow: hidden; }'],
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyClock, TinyClockField, TinyCrate, TinyCrateContent, TinyDrawer, TinyFlyout, TinyHint, TinyHintTrigger, TinyHolder, TinyHolderTrigger, TinyList, TinyLock, TinyNote, TinyNotice, TinyListTrigger, TinyMenu, TinyMenuTrigger, TinySheet, TinyTip, TinyTipTrigger };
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
