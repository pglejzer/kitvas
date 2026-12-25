// An invented published package in a temp project, for the reference run: compiled modules that
// carry the framework's own declarations, as an installed package ships them (no source for the
// framework's build tools), the framework's packages linked from kitvas's own node_modules, and one
// sheet of the kit. Nothing is copied from kitvas's packages and nothing is installed.

import { lstatSync, readFileSync, rmSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempProject } from '../../../render/helpers/temp-project.ts';

export const TINY = '@tiny/widgets';

/** The package's entry points, sorted, as the compiler lists them. */
export const TINY_ENTRIES = ['button', 'gauge', 'hint', 'list'].map((name) => `${TINY}/${name}`);

/** The framework's own packages a starter loads: a project that lacks one cannot run. */
export const STARTED = [
  '@angular/compiler',
  '@angular/core',
  '@angular/common',
  '@angular/platform-browser',
];

/** What those packages ask of a project. */
export const BESIDE = ['rxjs', 'tslib'];

/** The sheet of the kit the project holds (`source.styles`): Sass, so it must be compiled. */
export const TINY_SHEET = 'src/theme.scss';

/** What `TinyGauge` measures in the page: set by the kit's sheet only. */
export const TINY_GAP = '12px';

/** What `TinyCrumb` throws when it stands alone: a first line over 200 characters, then a second. */
export const CRUMB_WORDS = `wd-crumb must stand in a wd-crumbs: ${'put it inside one. '.repeat(12)}\nRead the guide of crumbs.`;

/** The version of the framework kitvas's node_modules hold, which the packages declare. */
export const frameworkVersion = (): string => {
  const file = join(PLUGIN_ROOT, 'node_modules', ...'@angular/core'.split('/'), 'package.json');
  const json: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof json !== 'object' || json === null || !('version' in json)) return '';
  return typeof json.version === 'string' ? json.version : '';
};

/** The factory declaration a class of `kind` carries: the invented packages' classes share it. */
export const factory = (
  name: string,
  version: string,
  kind: 'Component' | 'Directive' | 'Injectable',
): string =>
  `static ɵfac = i0.ɵɵngDeclareFactory({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: ${name},
    deps: [],
    target: i0.ɵɵFactoryTarget.${kind},
  });`;

/**
 * A button with a text input and a class only its running code sets, a part with a scoped sheet,
 * and a choice whose radio and option a property binding checks and selects.
 */
const button = (version: string): string => String.raw`import * as i0 from '@angular/core';
import { ElementRef, inject, input } from '@angular/core';

class TinyButton {
  tone = input('plain');
  constructor() {
    inject(ElementRef).nativeElement.classList.add('wd-button--ready');
  }
  ${factory('TinyButton', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.1.0',
    version: '${version}',
    type: TinyButton,
    isStandalone: true,
    selector: 'button[wd-button]',
    inputs: {
      tone: {
        classPropertyName: 'tone',
        publicName: 'tone',
        isSignal: true,
        isRequired: false,
        transformFunction: null,
      },
    },
    host: {
      properties: { 'class.wd-button--quiet': 'tone() === "quiet"' },
      classAttribute: 'wd-button',
    },
    ngImport: i0,
    template: '<span class="wd-button__label"><ng-content></ng-content></span>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyBadge {
  ${factory('TinyBadge', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyBadge,
    isStandalone: true,
    selector: 'wd-badge',
    host: { classAttribute: 'wd-badge' },
    ngImport: i0,
    template: '<span class="wd-badge__dot"></span><ng-content></ng-content>',
    isInline: true,
    styles: [':host { display: inline-flex; }\n.wd-badge__dot { width: 8px; height: 8px; }\n'],
  });
}

class TinyChoice {
  picked = true;
  name = 'Ada';
  ${factory('TinyChoice', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyChoice,
    isStandalone: true,
    selector: 'wd-choice',
    host: { classAttribute: 'wd-choice' },
    ngImport: i0,
    template:
      '<input type="radio" class="wd-choice__radio" [checked]="picked"><select class="wd-choice__size"><option>Small</option><option [selected]="picked">Large</option></select><input class="wd-choice__name" [value]="name"><textarea [value]="name"></textarea>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyBadge, TinyButton, TinyChoice };
`;

/**
 * A part that needs its parent, a component that throws its own words when it stands alone, and a
 * directive that throws given nothing, with the component whose view writes it on a template.
 */
const list = (version: string): string => `import * as i0 from '@angular/core';
import { InjectionToken, inject } from '@angular/core';

class TinyList {
  tone = 'calm';
  ${factory('TinyList', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyList,
    isStandalone: true,
    selector: 'wd-list',
    host: { classAttribute: 'wd-list' },
    ngImport: i0,
    template: '<ng-content></ng-content>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyListItem {
  list = inject(TinyList);
  ${factory('TinyListItem', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyListItem,
    isStandalone: true,
    selector: 'wd-list-item',
    host: {
      properties: { 'attr.data-tone': 'list.tone' },
      classAttribute: 'wd-list-item',
    },
    ngImport: i0,
    template: '<span class="wd-list-item__text"><ng-content></ng-content></span>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

const TINY_CRUMBS = new InjectionToken('TINY_CRUMBS');

class TinyCrumb {
  constructor() {
    if (inject(TINY_CRUMBS, { optional: true }) === null) {
      throw new Error(${JSON.stringify(CRUMB_WORDS)});
    }
  }
  ${factory('TinyCrumb', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyCrumb,
    isStandalone: true,
    selector: 'wd-crumb',
    host: { classAttribute: 'wd-crumb' },
    ngImport: i0,
    template: '<ng-content></ng-content>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyPeg {
  held;
  ngOnInit() {
    if (this.held === undefined) throw new Error('wd-peg holds nothing');
  }
  ${factory('TinyPeg', version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyPeg,
    isStandalone: true,
    selector: '[wdPeg]',
    inputs: { held: 'wdPeg' },
    ngImport: i0,
  });
}

class TinyRail {
  hat = 'hat';
  ${factory('TinyRail', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyRail,
    isStandalone: true,
    selector: 'wd-rail',
    ngImport: i0,
    template: '<b>Rail</b><ng-template [wdPeg]="hat"></ng-template>',
    isInline: true,
    dependencies: [{ kind: 'directive', type: TinyPeg, selector: '[wdPeg]', inputs: ['wdPeg'] }],
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TINY_CRUMBS, TinyCrumb, TinyList, TinyListItem, TinyPeg, TinyRail };
`;

/**
 * A component that needs what a provider function with no argument gives, and has an input its
 * constructor sets from those options. A second such function turns on the attributes the
 * framework writes for debugging, and a third takes an argument, so it is no function to call at
 * the start.
 */
const hint = (version: string): string => `import * as i0 from '@angular/core';
import {
  InjectionToken,
  inject,
  makeEnvironmentProviders,
  provideNgReflectAttributes,
} from '@angular/core';

const TINY_SETTINGS = new InjectionToken('TINY_SETTINGS');
const TINY_TONE = new InjectionToken('TINY_TONE');

function provideTinyWidgets() {
  return makeEnvironmentProviders([{ provide: TINY_SETTINGS, useValue: { size: 'small' } }]);
}

function provideTinyDebug() {
  return provideNgReflectAttributes();
}

function provideTinyTone(tone) {
  return makeEnvironmentProviders([{ provide: TINY_TONE, useValue: tone }]);
}

class TinyHint {
  settings = inject(TINY_SETTINGS);
  toned = inject(TINY_TONE, { optional: true }) !== null;
  size;
  constructor() {
    this.size = this.settings.size;
  }
  ${factory('TinyHint', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyHint,
    isStandalone: true,
    selector: 'wd-hint',
    inputs: { size: 'size' },
    host: {
      properties: {
        'class.wd-hint--small': 'settings.size === "small"',
        'class.wd-hint--toned': 'toned',
      },
      classAttribute: 'wd-hint',
    },
    ngImport: i0,
    template: '<ng-content></ng-content>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export {
  TINY_SETTINGS,
  TINY_TONE,
  TinyHint,
  provideTinyDebug,
  provideTinyTone,
  provideTinyWidgets,
};
`;

/**
 * A component with members of every kind a read may meet, one of them measured in the page and one
 * a method its template calls with two sets of arguments, and a component that asks the network
 * and keeps the framework waiting for the answer.
 */
const gauge = (version: string): string => String.raw`import * as i0 from '@angular/core';
import { PendingTasks, inject, input, signal } from '@angular/core';

class TinyScale {
  steps = 4;
}

class TinyState {
  open = false;
  size = { width: 4, unit: 'px' };
  note = undefined;
  constructor(owner) {
    this.owner = owner;
  }
}

class TinyGauge {
  label = signal('Speed');
  level = 3;
  marks = [0, 50, 100];
  state = new TinyState(this);
  gap = getComputedStyle(document.documentElement).getPropertyValue('--wd-gap').trim();
  pending = undefined;
  range = { low: 1, high: undefined, step: null };
  format = (value) => value + ' %';
  scale = new TinyScale();
  loop = {};
  ratio = Number.NaN;
  constructor() {
    this.loop.self = this.loop;
  }
  floats(which) {
    return which === 'label' && this.level > 2;
  }
  ${factory('TinyGauge', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyGauge,
    isStandalone: true,
    selector: 'wd-gauge',
    host: { classAttribute: 'wd-gauge' },
    ngImport: i0,
    template:
      "<span class=\"wd-gauge__label\" [class.wd-gauge__label--floats]=\"floats('label')\" [class.wd-gauge__label--hint]=\"floats('hint')\">{{ label() }}</span>",
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyPing {
  address = input('');
  answer = signal('waiting');
  tasks = inject(PendingTasks);
  ngOnInit() {
    this.tasks.run(async () => {
      try {
        await fetch(this.address(), { mode: 'no-cors' });
        this.answer.set('reached');
      } catch {
        this.answer.set('refused');
      }
    });
  }
  ${factory('TinyPing', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.1.0',
    version: '${version}',
    type: TinyPing,
    isStandalone: true,
    selector: 'wd-ping',
    inputs: {
      address: {
        classPropertyName: 'address',
        publicName: 'address',
        isSignal: true,
        isRequired: false,
        transformFunction: null,
      },
    },
    ngImport: i0,
    template: '',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyGauge, TinyPing };
`;

/** The entry point whose look its code writes into the page; no entry of `TINY_ENTRIES`. */
export const TINY_THEME_ENTRY = `${TINY}/theme`;

/**
 * A package that gives its look only as it runs: a provider function that takes a theme (and, with
 * no argument, gives one that sets nothing), a service that writes the theme into the page's head
 * as a sheet of its own, once, and a component that asks the service for it and has a sheet the
 * framework adds.
 */
const theme = (version: string): string => String.raw`import * as i0 from '@angular/core';
import { InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';

const TINY_THEME = new InjectionToken('TINY_THEME');

function provideTinyTheme(config = {}) {
  const theme = config.theme ?? { ink: 'unset', depth: 0 };
  return makeEnvironmentProviders([{ provide: TINY_THEME, useValue: theme }]);
}

class TinyPaint {
  theme = inject(TINY_THEME);
  painted = false;
  paint() {
    if (this.painted) return;
    this.painted = true;
    const sheet = document.createElement('style');
    sheet.textContent =
      ':root{--wd-ink:' + this.theme.ink + ';--wd-depth:' + this.theme.depth + 'px}';
    document.head.appendChild(sheet);
  }
  ${factory('TinyPaint', version, 'Injectable')}
  static ɵprov = i0.ɵɵngDeclareInjectable({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: TinyPaint,
    providedIn: 'root',
  });
}

class TinySwatch {
  constructor() {
    inject(TinyPaint).paint();
  }
  ${factory('TinySwatch', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinySwatch,
    isStandalone: true,
    selector: 'wd-swatch',
    host: { classAttribute: 'wd-swatch' },
    ngImport: i0,
    template: '<span class="wd-swatch__chip"></span>',
    isInline: true,
    styles: ['.wd-swatch__chip { width: 8px; height: 8px; }\n'],
  });
}

export { TINY_THEME, TinyPaint, TinySwatch, provideTinyTheme };
`;

const MODULES = { button, gauge, hint, list, theme };

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const version = frameworkVersion();
  const at = `node_modules/${TINY}`;
  const exported: Record<string, { default: string }> = {
    './package.json': { default: './package.json' },
  };
  const files: Record<string, string> = {};
  for (const [name, text] of Object.entries(MODULES)) {
    exported[`./${name}`] = { default: `./fesm2022/${name}.mjs` };
    files[`${at}/fesm2022/${name}.mjs`] = text(version);
  }
  const manifest = {
    name: TINY,
    version: '1.2.0',
    type: 'module',
    sideEffects: false,
    exports: exported,
    peerDependencies: { '@angular/core': version },
  };
  files[`${at}/package.json`] = `${JSON.stringify(manifest, null, 2)}\n`;
  return files;
}

/**
 * A new project with the invented package installed, the framework's packages linked beside it (a
 * junction on Windows, a plain link elsewhere), the kit's one sheet and `files` of its own, by
 * project path. It has no folder of kitvas.
 */
export function tinyProject(files: Record<string, string> = {}): string {
  return tempProject([...STARTED, ...BESIDE], {
    ...packageFiles(),
    [TINY_SHEET]: `$gap: ${TINY_GAP};\n:root {\n  --wd-gap: #{$gap};\n}\n`,
    ...files,
  });
}

/**
 * A project folder that only names its packages, for a run with fakes: the invented package and
 * each of `STARTED` but `lacking` have a folder with a package.json and nothing else.
 */
export function namedProject(lacking?: string): string {
  const files: Record<string, string> = {};
  for (const name of [TINY, ...STARTED]) {
    if (name === lacking) continue;
    files[`node_modules/${name}/package.json`] = `${JSON.stringify({ name, version: '1.0.0' })}\n`;
  }
  return tempProject([], files);
}

/**
 * Removes a project of this file. The links go first, one by one: a recursive delete must never
 * be able to reach kitvas's own node_modules through one. When a link stays, nothing is deleted.
 */
export function removeProject(dir: string): void {
  for (const name of [...STARTED, ...BESIDE]) {
    const path = join(dir, 'node_modules', ...name.split('/'));
    const linked = (): boolean =>
      lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() === true;
    try {
      if (linked()) unlinkSync(path);
    } catch {
      // Checked below.
    }
    if (linked()) return;
  }
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  } catch {
    // A file still in use; the system's temp folder is cleaned anyway.
  }
}
