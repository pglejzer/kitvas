// An invented published package for the reference run, with parts whose drawing depends on the
// page the run stands them in: parts that fill a parent that takes no area, a component that adds a
// style to the page for one instance and removes it when that instance is gone, panels that
// place themselves by the room around the element that opens them, one that hides by how far the
// page is scrolled, one a pressed pointer drags, and a component that loads a file the project does
// not serve. Built as `tiny-package.ts` builds its package: the framework's own declarations, the
// framework linked from kitvas's node_modules.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const PAGE = '@tiny/page';

/** The package's entry points, as the compiler lists them. */
export const PAGE_ENTRIES = [`${PAGE}/page`];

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

/** The members of a component that styles its own element with `css`. */
const styled = (css: string): string => `host = inject(ElementRef).nativeElement;
  constructor() {
    this.host.style.cssText = '${css}';
  }`;

/** The members of a component that adds a sheet keyed by its element's id for its instance. */
const sheeted = (
  prefix: string,
  add: string,
  remove: string,
): string => `host = inject(ElementRef).nativeElement;
  renderer = inject(Renderer2);
  sheet = document.createElement('style');
  constructor() {
    counter += 1;
    this.host.id = '${prefix}-' + counter;
    this.sheet.textContent = '#' + this.host.id + ' .wd-item{flex:1 0 100%}';
    ${add}
  }
  ngOnDestroy() {
    ${remove}
  }`;

/** The one module. */
const page = (version: string): string => `import * as i0 from '@angular/core';
import { ElementRef, Renderer2, inject, signal } from '@angular/core';

let counter = 0;

${component('TinyFrame', version, ['wd-frame', '<ng-content></ng-content>'], styled('display:block;position:relative;overflow:hidden'))}

${component('TinyPane', version, ['wd-pane', 'Pane'], `frame = inject(TinyFrame);\n  ${styled('position:absolute;inset:0;display:block')}`)}

${component('TinyBox', version, ['wd-box', '<ng-content></ng-content>'], '')}

${component('TinyLeaf', version, ['wd-leaf', ''], 'box = inject(TinyBox);')}

${component('TinySlide', version, ['wd-slide', '<div class="wd-item">One</div>'], sheeted('wd-slide', 'document.head.appendChild(this.sheet);', 'this.sheet.remove();'))}

${component('TinyReel', version, ['wd-reel', '<div class="wd-item">One</div>'], sheeted('wd-reel', 'this.renderer.appendChild(document.head, this.sheet);', 'this.renderer.removeChild(document.head, this.sheet);'))}

${component('TinyTall', version, ['wd-tall', '<div style="height:3000px"></div>'], '')}

${component(
  'TinyDrop',
  version,
  ['wd-drop', '@if (shown()) {<div class="wd-drop__panel" [attr.data-wd-flip]="flip">Hi</div>}'],
  `shown = signal(false);
  flip = false;
  show(event) {
    const target = event.currentTarget || event.target;
    this.flip = target.getBoundingClientRect().bottom + 120 > innerHeight;
    this.shown.set(true);
  }`,
)}

${component(
  'TinyLid',
  version,
  ['wd-lid', '@if (shown()) {<div class="wd-lid__panel" [attr.data-wd-flip]="flip">Hi</div>}'],
  `host = inject(ElementRef).nativeElement;
  shown = signal(false);
  flip = false;
  open() {
    this.flip = this.host.getBoundingClientRect().bottom + 120 > innerHeight;
    this.shown.set(true);
  }`,
)}

${component(
  'TinyLift',
  version,
  ['wd-lift', '@if (shown()) {<div class="wd-lift__up" style="position: fixed">Up</div>}'],
  `shown = signal(false);
  ngOnInit() {
    // As a button that takes a person back up, out of the page's flow: hidden while the page is
    // scrolled less than this.
    window.addEventListener('scroll', () => this.check(window.scrollY));
  }
  check(depth) {
    this.shown.set(depth > 100000);
  }`,
)}

${component(
  'TinyFlap',
  version,
  [
    'wd-flap',
    '<button>Open</button><div class="wd-flap__panel" style="position: absolute">Hi</div>',
  ],
  `${styled('display:block;position:relative')}
  ngAfterViewInit() {
    // As a panel open from the start: under its opener, or above it where the window has no room.
    const room = innerHeight - this.host.getBoundingClientRect().bottom;
    this.host.querySelector('.wd-flap__panel').style.top = room > 120 ? '35px' : '-135px';
  }`,
)}

${component(
  'TinyGrip',
  version,
  ['wd-grip', '<button>Move</button>'],
  `${styled('display:block;position:relative')}
  ngAfterViewInit() {
    let down = false;
    this.host.addEventListener('mousedown', () => { down = true; });
    document.addEventListener('mouseup', () => { down = false; });
    document.addEventListener('mousemove', (event) => {
      if (down) this.host.style.left = event.pageX + 'px';
    });
  }`,
)}

${component(
  'TinyEditor',
  version,
  ['wd-editor', 'Editor'],
  `ngOnInit() {
    const loader = document.createElement('script');
    loader.src = 'assets/editor.js';
    loader.addEventListener('error', () => {
      throw new Error('cannot load the editor');
    });
    document.head.appendChild(loader);
  }`,
)}

export { TinyBox, TinyDrop, TinyEditor, TinyFlap, TinyFrame, TinyGrip, TinyLeaf, TinyLid, TinyLift, TinyPane, TinyReel, TinySlide, TinyTall };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${PAGE}`;
  const version = frameworkVersion();
  const manifest = {
    name: PAGE,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './page': { default: './fesm2022/page.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/page.mjs`]: page(version),
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const pageProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
