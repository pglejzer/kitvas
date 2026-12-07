// An invented published package whose code sets what its view draws before the first draw, for the
// reference run: a list of weeks whose code fills a signal with rows of objects of a class (each a
// label beside a date) and titles itself, both when it starts, and hands the rows to a body that
// draws a day for each and works out its padding from what it is given. Built as `tiny-package.ts`
// builds its package: the framework's own declarations, the framework linked from kitvas's
// node_modules, and a declaration file the manifest names.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const WEEKS = '@tiny/weeks';

/** The package's entry points, as the compiler lists them. */
export const WEEKS_ENTRIES = [`${WEEKS}/weeks`];

/** The component declaration of `name`: its selector, template and the entries of `more`. */
const declared = (
  name: string,
  version: string,
  selector: string,
  template: string,
  more: string,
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

/** The one module: the cell, the body, then the weeks. */
const weeks = (version: string): string => `import * as i0 from '@angular/core';
import { signal } from '@angular/core';

class TinyCell {
  constructor(label) {
    this.label = label;
    this.date = new Date(2026, 4, Number(label));
  }
}

class TinyWeekBody {
  rows = [];
  _pad = null;
  ngOnChanges() {
    this._pad = this.rows.length > 0 ? '7%' : null;
  }
  ${declared(
    'TinyWeekBody',
    version,
    'wd-week-body',
    '<div class="wd-week" [style.padding-top]="_pad">@for (row of rows; track $index) {@for (day of row; track $index) {<span class="wd-week__day">{{ day.label }}</span>}}</div>',
    "\n    inputs: { rows: 'rows' },",
  )}
}

class TinyWeeks {
  _weeks = signal([]);
  _title = signal('');
  ngOnInit() {
    this._weeks.set([[new TinyCell('1'), new TinyCell('2')]]);
    this._title.set('May');
  }
  ${declared(
    'TinyWeeks',
    version,
    'wd-weeks',
    '<span class="wd-weeks__title">{{ _title() }}</span><wd-week-body [rows]="_weeks()"></wd-week-body>',
    "\n    dependencies: [{ kind: 'component', type: TinyWeekBody, selector: 'wd-week-body', inputs: ['rows'] }],",
  )}
}

export { TinyWeekBody, TinyWeeks };
`;

/** The declaration file: what the class of each input declares it as. */
const WEEKS_TYPES = `import * as i0 from '@angular/core';
import { WritableSignal } from '@angular/core';
interface TinyCell {
    label: string;
    date: Date;
}
declare class TinyWeekBody {
    rows: TinyCell[][];
    _pad: string | null;
    static ɵcmp: i0.ɵɵComponentDeclaration<TinyWeekBody, "wd-week-body", never, {}, {}, never, never, true, never>;
}
declare class TinyWeeks {
    _weeks: WritableSignal<TinyCell[][]>;
    _title: WritableSignal<string>;
    static ɵcmp: i0.ɵɵComponentDeclaration<TinyWeeks, "wd-weeks", never, {}, {}, never, never, true, never>;
}
export { TinyWeekBody, TinyWeeks };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${WEEKS}`;
  const version = frameworkVersion();
  const manifest = {
    name: WEEKS,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './weeks': { types: './types/weeks.d.ts', default: './fesm2022/weeks.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/weeks.mjs`]: weeks(version),
    [`${at}/types/weeks.d.ts`]: WEEKS_TYPES,
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const weeksProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
