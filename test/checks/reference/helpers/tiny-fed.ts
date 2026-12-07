// An invented published package whose components draw only what a service's stream hands them, for
// the reference run: a note keeps the text its service's `say` feeds the stream with, and a question
// keeps the request its service's `ask` feeds, drawing its text and the element it is anchored by.
// Built as `tiny-package.ts` builds its package: the framework's own declarations, the framework
// linked from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const FED = '@tiny/fed';

/** The package's entry points, as the compiler lists them. */
export const FED_ENTRIES = [`${FED}/fed`];

/** A service of the root, named `name`, whose body is `members`. */
const service = (name: string, version: string, members: string): string => `class ${name} {
  ${members}
  ${factory(name, version, 'Injectable')}
  static ɵprov = i0.ɵɵngDeclareInjectable({
    minVersion: '12.0.0',
    version: '${version}',
    ngImport: i0,
    type: ${name},
    providedIn: 'root',
  });
}`;

/** A component named `name` on `selector`, whose body is `members`, drawing `template`. */
const component = (
  name: string,
  version: string,
  [selector, template]: [string, string],
  members: string,
): string => `class ${name} {
  ${members}
  ${factory(name, version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.0.0',
    version: '${version}',
    type: ${name},
    isStandalone: true,
    selector: '${selector}',
    ngImport: i0,
    template: '${template}',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}`;

/** The one module: the two services and the two components that keep what they hand. */
const fed = (version: string): string => `import * as i0 from '@angular/core';
import { inject, signal } from '@angular/core';
import { Subject } from 'rxjs';

${service(
  'TinyNotes',
  version,
  `_said = new Subject();
  said = this._said.asObservable();
  say(text) {
    this._said.next(text);
  }`,
)}

${component(
  'TinyNote',
  version,
  ['wd-note', '@if (line()) {<p class="wd-note__line">{{ line() }}</p>}'],
  `notes = inject(TinyNotes);
  line = signal('');
  constructor() {
    this.notes.said.subscribe((text) => {
      this.line.set(text);
    });
  }`,
)}

${service(
  'TinyAsks',
  version,
  `asked = new Subject();
  ask(request) {
    if (request) this.asked.next(request);
  }`,
)}

${component(
  'TinyAsk',
  version,
  [
    'wd-ask',
    '@if (request(); as asked) {<p class="wd-ask__question" [attr.data-wd-on]="asked.anchor.tagName.toLowerCase()">{{ asked.question }}</p>}',
  ],
  `asks = inject(TinyAsks);
  request = signal(null);
  constructor() {
    this.asks.asked.subscribe((request) => {
      this.request.set(request);
    });
  }`,
)}

export { TinyAsk, TinyAsks, TinyNote, TinyNotes };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${FED}`;
  const version = frameworkVersion();
  const manifest = {
    name: FED,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './fed': { default: './fesm2022/fed.mjs' },
    },
    peerDependencies: { '@angular/core': version, rxjs: '*' },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/fed.mjs`]: fed(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const fedProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
