// An invented published package whose components only its own code opens, for the reference run.
// A picker's template draws nothing: its method `open`, which throws until a field has registered
// it, draws a panel in a pane at the end of the page that moves in and marks its grid in a timer
// once drawn and while it moves, and a press of the field does nothing. A
// toaster, a service, draws a shell in a pane holding a text it is given, or a component it is
// given. A list of choices holds objects that keep a date beside the label the view draws. A list
// of steps is kept in a list that is no array, each step's kind in a signal. A month gives the day
// it draws a cell its own class works out. A tab draws the label it is given, a directive that takes
// its template, where its own element stands. A cell reads its column's name as it is made. A field
// throws once its content holds no control, and a nav once its view starts with no panel given; a
// link in a nav reads, through the nav, whether it has a panel. A
// page draws nothing where it stands, its book drawing its label above it; a stage stands nowhere,
// its stages drawing only its label and never the stage itself. A card and a chip take their deck's
// token as optional, the deck drawing the label of each card it holds: a card draws only inside a
// template, so alone it draws nothing, and a chip draws its label alone; a shade draws its label
// alone too, hidden by its own code until a deck holds it. A tile, 0 high alone with
// its label filling it, takes its rack's token as optional; the rack sets each tile's height.
// Built as `tiny-package.ts` builds its package: the framework's own declarations, the framework
// linked from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const OPENERS = '@tiny/openers';

/** The package's entry points, as the compiler lists them. */
export const OPENERS_ENTRIES = [`${OPENERS}/widgets`];

/** What the picker throws when it is opened before a field registers it. */
export const NO_FIELD = 'wd-picker has no field';
/** What the field throws when its content holds no control. */
export const NO_CONTROL = 'wd-field has no control';
/** What the nav throws when no panel is given. */
export const NO_PANEL = 'wd-nav has no panel';

/** The component declaration of `name`: its selector, template and the entries of `more`. */
const declared = (
  name: string,
  version: string,
  selector: string,
  template: string,
  more = '',
): string => `${factory(name, version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${selector}',${more}
    ngImport: i0,
    template: '${template}',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });`;

/** The directive declaration of `name`: its selector and the entries of `more`. */
const directive = (
  name: string,
  version: string,
  selector: string,
  more = '',
): string => `${factory(name, version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${selector}',${more}
    ngImport: i0,
  });`;

/**
 * The one module: the picker with its panel and field, the toaster with its parts, the choices, and
 * the parts that stand only where their code needs them.
 */
const widgets = (version: string): string => `import * as i0 from '@angular/core';
import { ApplicationRef, ElementRef, EnvironmentInjector, InjectionToken, TemplateRef, ViewContainerRef, createComponent, inject, signal } from '@angular/core';

/** Puts an element in a pane of its own at the end of the page, as an overlay does. */
function inPane(element) {
  const pane = document.createElement('div');
  pane.className = 'wd-overlay';
  pane.appendChild(element);
  document.body.appendChild(pane);
}

/** Draws what \`made\` holds, attached to the application so it stays drawn. */
function drawn(app, made) {
  app.attachView(made.hostView);
  made.changeDetectorRef.detectChanges();
}

class TinyPickerPanel {
  picker = null;
  element = inject(ElementRef);
  ngAfterViewInit() {
    const host = this.element.nativeElement;
    const grid = host.firstElementChild;
    // As a package marks the cell it focuses once drawn: in a timer the stable signal does not wait for.
    setTimeout(() => grid.classList.add('wd-lit'), 30);
    // As a package marks its panel while it moves in: from the animation's own events.
    host.addEventListener('animationstart', () => grid.classList.add('wd-moving'));
    host.addEventListener('animationend', () => grid.classList.remove('wd-moving'));
  }
  ${declared(
    'TinyPickerPanel',
    version,
    'wd-picker-panel',
    '<div class="wd-picker-panel__grid">{{ picker.label }}</div>',
    "\n    styles: ['@keyframes wd-in { from { opacity: 0; } } wd-picker-panel { display: block; animation: wd-in 200ms; }'],",
  )}
}

class TinyPicker {
  label = 'May';
  opened = false;
  field = null;
  app = inject(ApplicationRef);
  injector = inject(EnvironmentInjector);
  register(field) {
    this.field = field;
  }
  open() {
    if (this.field === null) throw new Error('${NO_FIELD}');
    const panel = createComponent(TinyPickerPanel, { environmentInjector: this.injector });
    panel.instance.picker = this;
    inPane(panel.location.nativeElement);
    drawn(this.app, panel);
    this.opened = true;
  }
  ${declared('TinyPicker', version, 'wd-picker', '')}
}

class TinyPickerField {
  set picker(picker) {
    picker?.register(this);
  }
  ${directive(
    'TinyPickerField',
    version,
    'input[wdPickerFor]',
    "\n    inputs: { picker: ['wdPickerFor', 'picker'] },",
  )}
}

class TinyToastShell {
  shown = false;
  ${declared(
    'TinyToastShell',
    version,
    'wd-toast-shell',
    '<div class="wd-toast-shell__surface"><ng-content></ng-content></div>',
    "\n    host: { properties: { 'class.wd-toast-shell--shown': 'shown' }, classAttribute: 'wd-toast-shell' },",
  )}
}

class TinyToastText {
  message = '';
  ${declared('TinyToastText', version, 'wd-toast-text', '<span class="wd-toast-text__label">{{ message }}</span>')}
}

class TinyToaster {
  app = inject(ApplicationRef);
  injector = inject(EnvironmentInjector);
  show(message) {
    return this.attach(TinyToastText, message);
  }
  showFrom(component) {
    return this.attach(component, null);
  }
  attach(component, message) {
    const content = createComponent(component, { environmentInjector: this.injector });
    if (message !== null) content.instance.message = message;
    const shell = createComponent(TinyToastShell, {
      environmentInjector: this.injector,
      projectableNodes: [[content.location.nativeElement]],
    });
    shell.instance.shown = true;
    inPane(shell.location.nativeElement);
    drawn(this.app, content);
    drawn(this.app, shell);
    return { instance: content.instance, shell: shell.instance };
  }
  ${factory('TinyToaster', version, 'Injectable')}
  static ɵprov = i0.ɵɵngDeclareInjectable({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: TinyToaster,
    providedIn: 'root',
  });
}

class TinyChoices {
  _choices = [9, 10].map((hour) => ({ value: new Date(2026, 0, 1, hour), label: hour + ':00' }));
  ${declared(
    'TinyChoices',
    version,
    'wd-choices',
    '@for (choice of _choices; track choice.value) {<span class="wd-choice">{{ choice.label }}</span>}',
  )}
}

/** A list that iterates its items and is no array, as a package's code keeps what a query found. */
class TinyKept {
  constructor(items) {
    this.items = items;
    this.length = items.length;
  }
  [Symbol.iterator]() {
    return this.items[Symbol.iterator]();
  }
}

class TinySteps {
  _steps = new TinyKept(['One', 'Two'].map((label) => ({ label, kind: signal('number') })));
  ${declared(
    'TinySteps',
    version,
    'wd-steps',
    '@for (step of _steps; track step) {<span class="wd-step">{{ step.label }}</span>}',
  )}
}

class TinyDay {
  cell = 0;
  ${declared(
    'TinyDay',
    version,
    'wd-day',
    '<span class="wd-day__cell">{{ cell }}</span>',
    "\n    inputs: { cell: 'cell' },",
  )}
}

class TinyMonth {
  first = 3;
  ${declared(
    'TinyMonth',
    version,
    'wd-month',
    '<wd-day [cell]="first - 1"></wd-day>',
    "\n    dependencies: [{ kind: 'component', type: TinyDay, selector: 'wd-day', inputs: ['cell'] }],",
  )}
}

class TinyTabLabel {
  template = inject(TemplateRef);
  kind = 'label';
  ${directive('TinyTabLabel', version, '[wdTabLabel]')}
}

class TinyTab {
  label = undefined;
  views = inject(ViewContainerRef);
  ngAfterContentInit() {
    // As a package draws the label it is given where its own element stands.
    if (this.label) this.views.createEmbeddedView(this.label.template);
  }
  ${declared(
    'TinyTab',
    version,
    'wd-tab',
    '<span class="wd-tab__head"></span>',
    "\n    queries: [{ propertyName: 'label', first: true, predicate: TinyTabLabel, descendants: true }],",
  )}
}

class TinyColumn {
  classNames = undefined;
  set name(name) {
    this.classNames = ['wd-column-' + name.replace(/[^a-z0-9_-]/gi, '-')];
  }
  ${directive('TinyColumn', version, '[wdColumn]', "\n    inputs: { name: ['wdColumn', 'name'] },")}
}

class TinyCell {
  constructor() {
    // As a package's cell reads its column's name as it is made, ahead of any binding.
    const names = inject(TinyColumn).classNames;
    inject(ElementRef).nativeElement.classList.add(...names);
  }
  ${declared('TinyCell', version, 'wd-cell', '<ng-content></ng-content>')}
}

class TinyControl {}

class TinyInput {
  ${directive(
    'TinyInput',
    version,
    'input[wdInput]',
    '\n    providers: [{ provide: TinyControl, useExisting: TinyInput }],',
  )}
}

class TinyField {
  control = undefined;
  ngAfterContentInit() {
    if (!this.control) throw new Error('${NO_CONTROL}');
  }
  ${declared(
    'TinyField',
    version,
    'wd-field',
    '<div class="wd-field__body"><ng-content></ng-content></div>',
    "\n    queries: [{ propertyName: 'control', first: true, predicate: TinyControl, descendants: true }],",
  )}
}

class TinyNavPanel {
  ${declared(
    'TinyNavPanel',
    version,
    'wd-nav-panel',
    '<div class="wd-nav-panel__body"><ng-content></ng-content></div>',
  )}
}

class TinyNav {
  panel = undefined;
  ngAfterViewInit() {
    if (!this.panel) throw new Error('${NO_PANEL}');
  }
  ${declared(
    'TinyNav',
    version,
    'wd-nav',
    '<div class="wd-nav__links"><ng-content></ng-content></div>',
    "\n    inputs: { panel: 'panel' },",
  )}
}

class TinyNavLink {
  nav = inject(TinyNav);
  ${declared(
    'TinyNavLink',
    version,
    'wd-nav-link',
    '<ng-content></ng-content>',
    "\n    host: { properties: { 'attr.role': 'nav.panel ? \"tab\" : null' } },",
  )}
}

class TinyPage {
  label = '';
  ${declared(
    'TinyPage',
    version,
    'wd-page',
    '<ng-content></ng-content>',
    "\n    inputs: { label: 'label' },\n    styles: ['wd-page { display: none; }'],",
  )}
}

class TinyBook {
  pages = undefined;
  ${declared(
    'TinyBook',
    version,
    'wd-book',
    '<div class="wd-book__head">@for (page of pages ?? []; track page) {<span class="wd-book__label">{{ page.label }}</span>}</div><ng-content></ng-content>',
    "\n    queries: [{ propertyName: 'pages', predicate: TinyPage }],",
  )}
}

class TinyStage {
  label = '';
  ${declared('TinyStage', version, 'wd-stage', '<ng-content></ng-content>', "\n    inputs: { label: 'label' },")}
}

class TinyStages {
  stages = undefined;
  ${declared(
    'TinyStages',
    version,
    'wd-stages',
    '@for (stage of stages ?? []; track stage) {<span class="wd-stages__label">{{ stage.label }}</span>}',
    "\n    queries: [{ propertyName: 'stages', predicate: TinyStage }],",
  )}
}

class TinyVeil {
  label = '';
  ${declared('TinyVeil', version, 'wd-veil', '<ng-content></ng-content>', "\n    inputs: { label: 'label' },")}
}

class TinyVeils {
  veils = undefined;
  ${declared(
    'TinyVeils',
    version,
    'wd-veils',
    '<div style="height: 0"><div style="visibility: hidden">@for (veil of veils ?? []; track veil) {<span class="wd-veils__label">{{ veil.label }}</span>}</div></div>',
    "\n    queries: [{ propertyName: 'veils', predicate: TinyVeil }],",
  )}
}

const TINY_DECK = new InjectionToken('TINY_DECK');

class TinyCard {
  label = '';
  deck = inject(TINY_DECK, { optional: true });
  ${declared(
    'TinyCard',
    version,
    'wd-card',
    '<ng-template><ng-content></ng-content></ng-template>',
    "\n    inputs: { label: 'label' },",
  )}
}

class TinyChip {
  label = '';
  deck = inject(TINY_DECK, { optional: true });
  ${declared(
    'TinyChip',
    version,
    'wd-chip',
    '<span class="wd-chip__label">{{ label }}</span>',
    "\n    inputs: { label: 'label' },",
  )}
}

class TinyShade {
  label = '';
  deck = inject(TINY_DECK, { optional: true });
  ${declared(
    'TinyShade',
    version,
    'wd-shade',
    '<span class="wd-shade__label">{{ label }}</span>',
    "\n    inputs: { label: 'label' },\n    host: { properties: { 'style.visibility': 'deck ? null : \"hidden\"' } },",
  )}
}

class TinyDeck {
  cards = undefined;
  ${declared(
    'TinyDeck',
    version,
    'wd-deck',
    '<div class="wd-deck__head">@for (card of cards ?? []; track card) {<span class="wd-deck__label">{{ card.label }}</span>}</div><ng-content></ng-content>',
    "\n    providers: [{ provide: TINY_DECK, useExisting: TinyDeck }],\n    queries: [{ propertyName: 'cards', predicate: TinyCard }],",
  )}
}

const TINY_RACK = new InjectionToken('TINY_RACK');

class TinyTile {
  label = '';
  rack = inject(TINY_RACK, { optional: true });
  element = inject(ElementRef);
  ${declared(
    'TinyTile',
    version,
    'wd-tile',
    '<span class="wd-tile__label" style="position: absolute; inset: 0">{{ label }}</span>',
    "\n    inputs: { label: 'label' },\n    host: { styleAttribute: 'display: block; position: relative; height: 0' },",
  )}
}

class TinyRack {
  tiles = undefined;
  ngAfterContentInit() {
    for (const tile of this.tiles ?? []) tile.element.nativeElement.style.height = '20px';
  }
  ${declared(
    'TinyRack',
    version,
    'wd-rack',
    '<ng-content></ng-content>',
    "\n    providers: [{ provide: TINY_RACK, useExisting: TinyRack }],\n    queries: [{ propertyName: 'tiles', predicate: TinyTile }],",
  )}
}

export { TinyBook, TinyCard, TinyCell, TinyChip, TinyChoices, TinyColumn, TinyDay, TinyDeck, TinyField, TinyInput, TinyMonth, TinyNav, TinyNavLink, TinyNavPanel, TinyPage, TinyPicker, TinyPickerField, TinyPickerPanel, TinyRack, TinyShade, TinyStage, TinyStages, TinySteps, TinyTab, TinyTabLabel, TinyTile, TinyToastShell, TinyToastText, TinyToaster, TinyVeil, TinyVeils };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${OPENERS}`;
  const version = frameworkVersion();
  const manifest = {
    name: OPENERS,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './widgets': { default: './fesm2022/widgets.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/widgets.mjs`]: widgets(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const openersProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
