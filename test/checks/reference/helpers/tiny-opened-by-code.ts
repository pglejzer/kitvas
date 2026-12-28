// An invented published package whose components only its own code opens, for the reference run.
// A picker's template draws nothing: its method `open`, which throws until a field has registered
// it, draws a panel in a pane at the end of the page that moves in and marks its grid in a timer
// once drawn and while it moves, and a press of the field does nothing. A
// toaster, a service, draws a shell in a pane holding a text it is given, or a component it is
// given, and ends the one it drew before as it draws the next. A list of choices holds objects that keep a date beside the label the view draws. A list
// of steps is kept in a list that is no array, each step's kind in a signal. A month gives the day
// it draws a cell its own class works out. A tab draws the label it is given, a directive that takes
// its template, where its own element stands. A cell reads its column's name as it is made. A field
// throws once its content holds no control, and a nav once its view starts with no panel given; a
// link in a nav reads, through the nav, whether it has a panel. A
// page draws nothing where it stands, its book drawing its label above it; a stage stands nowhere,
// its stages drawing only its label and never the stage itself; a strip stands nowhere either, its
// grid drawing the cell the strip's own view holds on a template. A card and a chip take their deck's
// token as optional, the deck drawing the label of each card it holds: a card draws only inside a
// template, so alone it draws nothing, and a chip draws its label alone; a shade draws its label
// alone too, hidden by its own code until a deck holds it. A tile, 0 high alone with
// its label filling it, takes its rack's token as optional; the rack sets each tile's height. Three
// parts whose own code answers a person: a lamp marks itself while it has focus, a rail hands the
// focus its own element is given to the action inside it, and a key marks itself from a press until
// it loses focus, and writes on a press what the page shows of its frame, of the face of its text
// and where it lies. A flip keeps what a press does until the next press. A knob stands out of flow,
// as high as the frame it stands in, which is only as high as the text it holds. A latch takes the
// token its ward gives, so alone it throws; a frame later the ward draws it, a warden (a service) the ward.
// Slats draw nothing alone, a blind's template draws them, and an awning's code draws some at the
// end of the page as it starts.
// Built as `tiny-package.ts` builds its package, the framework linked from kitvas's node_modules.

import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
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
  last = null;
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
  ${declared(
    'TinyToastText',
    version,
    'wd-toast-text',
    '<span class="wd-toast-text__label">{{ message }}</span>',
    "\n    styles: ['wd-toast-text { letter-spacing: 1.5px; }'],",
  )}
}

class TinyToaster {
  app = inject(ApplicationRef);
  injector = inject(EnvironmentInjector);
  last = null;
  show(message) {
    return this.attach(TinyToastText, message);
  }
  showFrom(component, settings) {
    return this.attach(component, settings.message ?? null);
  }
  showWith(options) {
    return this.attach(options.body, null);
  }
  attach(component, message) {
    // One toast at a time: the one before is gone, and the framework drops its sheet with it.
    this.last?.content.destroy();
    this.last?.shell.destroy();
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
    this.last = { content, shell };
    return { instance: content.instance, shell: shell.instance };
  }
  ${factory('TinyToaster', version, 'Injectable')}
  static ɵprov = i0.ɵɵngDeclareInjectable({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: TinyToaster,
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

class TinySlats {
  marks = [];
  ${declared(
    'TinySlats',
    version,
    '[wdSlats]',
    '@for (mark of marks; track mark) {<span class="wd-slats__mark">{{ mark }}</span>}',
    "\n    inputs: { marks: 'marks' },",
  )}
}

class TinyBlind {
  marks = ['One', 'Two'];
  ${declared(
    'TinyBlind',
    version,
    'wd-blind',
    '<div wdSlats [marks]="marks"></div>',
    "\n    dependencies: [{ kind: 'component', type: TinySlats, selector: '[wdSlats]', inputs: ['marks'] }],",
  )}
}

class TinyAwning {
  app = inject(ApplicationRef);
  injector = inject(EnvironmentInjector);
  slats = null;
  ngOnInit() {
    // As a package whose panel stands open from the start, at the end of the page.
    this.slats = createComponent(TinySlats, { environmentInjector: this.injector, hostElement: document.createElement('div') });
    this.slats.instance.marks = ['Stray'];
    inPane(this.slats.location.nativeElement);
    drawn(this.app, this.slats);
  }
  ngOnDestroy() {
    this.slats.destroy();
  }
  ${declared('TinyAwning', version, 'wd-awning', '<span class="wd-awning__text">Awning</span>')}
}

const TINY_WARD = new InjectionToken('TINY_WARD');

class TinyLatch {
  ward = inject(TINY_WARD);
  ${declared('TinyLatch', version, 'wd-latch', '<b class="wd-latch__bar">Shut</b>')}
}

class TinyWard {
  shown = signal(false);
  // As a package that draws its parts once it measured itself.
  frame = requestAnimationFrame(() => this.shown.set(true));
  ${declared(
    'TinyWard',
    version,
    'wd-ward',
    '@if (shown()) {<wd-latch></wd-latch>}',
    "\n    providers: [{ provide: TINY_WARD, useExisting: TinyWard }],\n    dependencies: [{ kind: 'component', type: TinyLatch, selector: 'wd-latch' }],",
  )}
}

class TinyWarden {
  app = inject(ApplicationRef);
  injector = inject(EnvironmentInjector);
  show() {
    const ward = createComponent(TinyWard, { environmentInjector: this.injector });
    inPane(ward.location.nativeElement);
    drawn(this.app, ward);
  }
  ${factory('TinyWarden', version, 'Injectable')}
  static ɵprov = i0.ɵɵngDeclareInjectable({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: TinyWarden,
  });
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

class TinyGridRow {
  constructor() {
    // As a package's outlet hands its table the place the rows are drawn in.
    inject(TinyGrid).row = inject(ViewContainerRef);
  }
  ${directive('TinyGridRow', version, '[wdGridRow]')}
}

class TinyGrid {
  row = undefined;
  strip = undefined;
  ngAfterContentInit() {
    // As a package's table draws the cell a column gives it, and never the column's own element.
    if (this.strip) this.row.createEmbeddedView(this.strip.cell);
  }
  ${declared(
    'TinyGrid',
    version,
    'wd-grid',
    '<div class="wd-grid__row"><ng-container wdGridRow></ng-container></div>',
    "\n    dependencies: [{ kind: 'directive', type: TinyGridRow, selector: '[wdGridRow]' }],",
  )}
}

class TinyStripCell {
  constructor() {
    inject(TinyStrip).cell = inject(TemplateRef);
  }
  ${directive('TinyStripCell', version, '[wdStripCell]')}
}

class TinyStrip {
  label = '';
  cell = undefined;
  constructor() {
    // As a package's column of its own registers with the table it stands in.
    inject(TinyGrid).strip = this;
  }
  ${declared(
    'TinyStrip',
    version,
    'wd-strip',
    '<ng-template wdStripCell><b class="wd-strip__cell">{{ label }}</b></ng-template>',
    "\n    inputs: { label: 'label' },\n    dependencies: [{ kind: 'directive', type: TinyStripCell, selector: '[wdStripCell]' }],",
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

class TinyLamp {
  constructor() {
    // As a package marks the control that has focus: from the focus events, in its own code.
    const host = inject(ElementRef).nativeElement;
    host.addEventListener('focus', () => host.classList.add('wd-lamp--lit'));
    host.addEventListener('blur', () => host.classList.remove('wd-lamp--lit'));
  }
  ${declared(
    'TinyLamp',
    version,
    'button[wdLamp]',
    '<ng-content></ng-content>',
    "\n    host: { classAttribute: 'wd-lamp' },",
  )}
}

class TinyRail {
  constructor() {
    // As a package hands the focus its own element is given to the action inside it.
    const host = inject(ElementRef).nativeElement;
    host.setAttribute('tabindex', '-1');
    host.addEventListener('focus', () => host.querySelector('.wd-rail__action').focus());
  }
  ${declared(
    'TinyRail',
    version,
    'wd-rail',
    '<span class="wd-rail__action" tabindex="-1"><ng-content></ng-content></span>',
  )}
}

class TinyKey {
  constructor() {
    // As a package marks a control from a press until it loses focus, and as one that sizes what it
    // draws on a press by the page: what the page shows of its frame and of the face its text is in.
    const host = inject(ElementRef).nativeElement;
    host.addEventListener('mousedown', () => {
      host.classList.add('wd-key--down');
      const face = [...document.fonts].some((one) => one.family === 'Wd Face' && one.status === 'loaded');
      const top = Math.round(host.getBoundingClientRect().top);
      host.setAttribute('data-wd-page', getComputedStyle(document.body).paddingLeft + ' ' + face + ' ' + top);
    });
    host.addEventListener('blur', () => {
      host.classList.remove('wd-key--down');
      host.removeAttribute('data-wd-page');
    });
  }
  ${declared(
    'TinyKey',
    version,
    'button[wdKey]',
    '<ng-content></ng-content>',
    "\n    host: { classAttribute: 'wd-key' },",
  )}
}

class TinyBand {
  constructor() {
    // As a package that draws itself by the window's width: from a media query, in its own code.
    const host = inject(ElementRef).nativeElement;
    const narrow = matchMedia('(max-width: 599px)');
    const mark = () => host.classList.toggle('wd-band--narrow', narrow.matches);
    narrow.addEventListener('change', mark);
    mark();
  }
  ${declared(
    'TinyBand',
    version,
    'wd-band',
    '<ng-content></ng-content>',
    "\n    host: { classAttribute: 'wd-band' },",
  )}
}

class TinyFlip {
  constructor() {
    // As a package whose press changes what it holds until it is pressed again.
    const host = inject(ElementRef).nativeElement;
    host.addEventListener('mousedown', () => host.classList.toggle('wd-flip--on'));
  }
  ${declared(
    'TinyFlip',
    version,
    'button[wdFlip]',
    '<ng-content></ng-content>',
    "\n    host: { classAttribute: 'wd-flip' },",
  )}
}

class TinyWake {
  constructor() {
    this.host = inject(ElementRef).nativeElement;
    this.host.addEventListener('focus', () => this.host.classList.add('wd-wake--lit'));
    this.host.addEventListener('blur', () => this.host.classList.remove('wd-wake--lit'));
  }
  ngAfterViewInit() {
    // As a package gives its control focus as it starts, and marks it from the focus events.
    this.host.focus();
  }
  ${declared(
    'TinyWake',
    version,
    'button[wdWake]',
    '<ng-content></ng-content>',
    "\n    host: { classAttribute: 'wd-wake' },",
  )}
}

class TinyFrame {
  ${declared(
    'TinyFrame',
    version,
    'wd-frame',
    '<ng-content></ng-content>',
    "\n    host: { styleAttribute: 'display: flex; position: relative' },",
  )}
}

class TinyKnob {
  ${declared(
    'TinyKnob',
    version,
    'wd-knob',
    '',
    "\n    host: { styleAttribute: 'position: absolute; width: 4px; height: 100%' },",
  )}
  ngOnDestroy() {
    throw Error('the knob was never turned');
  }
}

export { TinyAwning, TinyBand,TinyBlind, TinyBook, TinyCard, TinyCell, TinyChip, TinyChoices, TinyColumn, TinyDay, TinyDeck, TinyField, TinyFlip, TinyFrame, TinyGrid, TinyKnob, TinyInput, TinyKey, TinyLamp, TinyLatch, TinyMonth, TinyNav, TinyNavLink, TinyNavPanel, TinyPage, TinyPicker, TinyPickerField, TinyPickerPanel, TinyRack, TinyRail, TinyShade, TinySlats, TinyStage, TinyStages, TinySteps, TinyStrip, TinyTab, TinyTabLabel, TinyTile, TinyToastShell, TinyToastText, TinyToaster, TinyVeil, TinyVeils, TinyWake, TinyWard, TinyWarden };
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

/** The project's sheet: the key's text is set in a face it loads from a file of the project. */
export const FACE_SHEET = 'src/face.css';

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it, and its sheet with the face's file. Removed by `removeProject` of `tiny-package.ts`, which
 * unlinks the same packages first.
 */
export function openersProject(): string {
  const project = tempProject([...STARTED, ...BESIDE], {
    ...packageFiles(),
    [FACE_SHEET]:
      '@font-face { font-family: "Wd Face"; src: url("./face.woff2") format("woff2"); }\nbutton[wdKey] { display: block; margin: 0; font-family: "Wd Face", serif; }\n',
  });
  copyFileSync(
    join(PLUGIN_ROOT, 'kits', 'kitvas-ui', 'fonts', 'figtree-latin-wght-normal.woff2'),
    join(project, 'src', 'face.woff2'),
  );
  return project;
}
