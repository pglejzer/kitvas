// An invented published package whose component a person's event opens, for the reference run: it
// draws nothing until its state is set, which its method sets once given the event, placing what
// it draws by the element the event happened on and by where in the page. Built as
// `tiny-package.ts` builds its package: the framework's own declarations, the framework linked
// from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const BUBBLES = '@tiny/bubbles';

/** The package's entry points, as the compiler lists them. */
export const BUBBLES_ENTRIES = [`${BUBBLES}/bubble`];

/**
 * The one module: a bubble its method `show` opens, given the event, and a button its method `check`
 * draws, given a number above its threshold.
 */
const bubble = (version: string): string => `import * as i0 from '@angular/core';
import { signal } from '@angular/core';

class TinyBubble {
  shown = signal(false);
  on = '';
  placed = false;
  show(event, target) {
    const element = target || event.currentTarget || event.target;
    this.on = element.tagName.toLowerCase();
    this.placed = typeof event.pageX === 'number' && typeof event.pageY === 'number';
    event.stopPropagation();
    this.shown.set(true);
  }
  ${factory('TinyBubble', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.0.0',
    version: '${version}',
    type: TinyBubble,
    isStandalone: true,
    selector: 'wd-bubble',
    ngImport: i0,
    template: '@if (shown()) {<div class="wd-bubble__panel" [attr.data-wd-on]="on" [attr.data-wd-placed]="placed">Hi</div>}',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyRise {
  threshold = signal(300);
  render = signal(false);
  check(depth) {
    if (depth > this.threshold()) this.render.set(true);
  }
  ${factory('TinyRise', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '17.0.0',
    version: '${version}',
    type: TinyRise,
    isStandalone: true,
    selector: 'wd-rise',
    ngImport: i0,
    template: '@if (render()) {<button class="wd-rise__up">Up</button>}',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyBubble, TinyRise };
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
      './bubble': { default: './fesm2022/bubble.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/bubble.mjs`]: bubble(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const bubblesProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
