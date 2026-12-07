// An invented published package whose components a parent draws, for the reference run: a tree
// that draws a row for each of its items from the definition its content holds, where its outlet
// stands, and throws when it starts with no way to read levels; and a grid that throws when it
// starts with no columns. Built as `tiny-package.ts` builds its package: the framework's own
// declarations, the framework linked from kitvas's node_modules, and a declaration file the
// manifest names, which the compiler reads the types of inputs from.

import { tempProject } from '../../../render/helpers/temp-project.ts';
import { BESIDE, factory, frameworkVersion, STARTED } from './tiny-package.ts';

export const ROWS = '@tiny/rows';

/** The package's entry points, as the compiler lists them. */
export const ROWS_ENTRIES = [`${ROWS}/rows`];

/** The one module: the definition, the outlet, the row and the tree, then the grid. */
const rows = (version: string): string => `import * as i0 from '@angular/core';
import { TemplateRef, ViewContainerRef, inject } from '@angular/core';

class TinyRowDef {
  template = inject(TemplateRef);
  ${factory('TinyRowDef', version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyRowDef,
    isStandalone: true,
    selector: '[wdRowDef]',
    ngImport: i0,
  });
}

class TinyRowOutlet {
  viewContainer = inject(ViewContainerRef);
  ${factory('TinyRowOutlet', version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyRowOutlet,
    isStandalone: true,
    selector: '[wdRowOutlet]',
    ngImport: i0,
  });
}

class TinyTree {
  control;
  levelOf;
  childrenOf;
  items;
  _defs;
  _outlet;
  _drawn = false;
  ngOnInit() {
    this._checkWays();
  }
  _checkWays() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) {
      let ways = 0;
      if (this.control) ways++;
      if (this.levelOf) ways++;
      if (this.childrenOf) ways++;
      if (!ways) {
        throw Error('wd-tree: give it a way to read levels.');
      } else if (ways > 1) {
        throw Error('wd-tree: give it one way only.');
      }
    }
  }
  ngAfterContentChecked() {
    const definition = this._defs.first;
    if (this._drawn || definition === undefined) return;
    this._drawn = true;
    for (const item of this.items ?? []) {
      this._outlet.viewContainer.createEmbeddedView(definition.template, { $implicit: item });
    }
  }
  ${factory('TinyTree', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyTree,
    isStandalone: true,
    selector: 'wd-tree',
    inputs: { control: 'control', levelOf: 'levelOf', childrenOf: 'childrenOf', items: 'items' },
    host: { attributes: { role: 'tree' }, classAttribute: 'wd-tree' },
    queries: [{ propertyName: '_defs', predicate: TinyRowDef, descendants: true }],
    viewQueries: [
      { propertyName: '_outlet', first: true, predicate: TinyRowOutlet, descendants: true, static: true },
    ],
    ngImport: i0,
    template: '<ng-container wdRowOutlet></ng-container>',
    isInline: true,
    dependencies: [{ kind: 'directive', type: TinyRowOutlet, selector: '[wdRowOutlet]' }],
    encapsulation: i0.ViewEncapsulation.None,
  });
}

class TinyRow {
  tree = inject(TinyTree);
  ${factory('TinyRow', version, 'Directive')}
  static ɵdir = i0.ɵɵngDeclareDirective({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyRow,
    isStandalone: true,
    selector: 'wd-row',
    host: { attributes: { role: 'treeitem' }, classAttribute: 'wd-row' },
    ngImport: i0,
  });
}

class TinyGrid {
  _cols = 0;
  get cols() {
    return this._cols;
  }
  set cols(value) {
    this._cols = Number(value);
  }
  ngOnInit() {
    this._checkCols();
  }
  _checkCols() {
    if (!this.cols && (typeof ngDevMode === 'undefined' || ngDevMode)) {
      throw Error('wd-grid: must pass in a number of columns.');
    }
  }
  ${factory('TinyGrid', version, 'Component')}
  static ɵcmp = i0.ɵɵngDeclareComponent({
    minVersion: '14.0.0',
    version: '${version}',
    type: TinyGrid,
    isStandalone: true,
    selector: 'wd-grid',
    inputs: { cols: 'cols' },
    host: { classAttribute: 'wd-grid' },
    ngImport: i0,
    template: '<div class="wd-grid__cells"><ng-content></ng-content></div>',
    isInline: true,
    encapsulation: i0.ViewEncapsulation.None,
  });
}

export { TinyGrid, TinyRow, TinyRowDef, TinyRowOutlet, TinyTree };
`;

/** The declaration file: what the class of each input declares it as. */
const ROWS_TYPES = `import * as i0 from '@angular/core';
import { TemplateRef, ViewContainerRef } from '@angular/core';
interface TinySource<T> {
    connect(): T[];
}
interface TinyControl<T> {
    expand(node: T): void;
}
type TinyNumberInput = string | number | null | undefined;
declare class TinyRowDef<T> {
    template: TemplateRef<T>;
    static ɵdir: i0.ɵɵDirectiveDeclaration<TinyRowDef<unknown>, "[wdRowDef]", never, {}, {}, never, never, true, never>;
}
declare class TinyRowOutlet {
    viewContainer: ViewContainerRef;
    static ɵdir: i0.ɵɵDirectiveDeclaration<TinyRowOutlet, "[wdRowOutlet]", never, {}, {}, never, never, true, never>;
}
declare class TinyTree<T> {
    control?: TinyControl<T>;
    levelOf?: (node: T) => number;
    childrenOf?: (node: T) => T[];
    items?: TinySource<T> | T[];
    static ɵcmp: i0.ɵɵComponentDeclaration<TinyTree<unknown>, "wd-tree", never, {}, {}, never, never, true, never>;
}
declare class TinyRow<T> {
    tree: TinyTree<T>;
    static ɵdir: i0.ɵɵDirectiveDeclaration<TinyRow<unknown>, "wd-row", never, {}, {}, never, never, true, never>;
}
declare class TinyGrid {
    get cols(): number;
    set cols(value: TinyNumberInput);
    static ɵcmp: i0.ɵɵComponentDeclaration<TinyGrid, "wd-grid", never, {}, {}, never, ["*"], true, never>;
}
export { TinyGrid, TinyRow, TinyRowDef, TinyRowOutlet, TinyTree };
`;

/** The package's files by their path in the project, forward slashes. */
function packageFiles(): Record<string, string> {
  const at = `node_modules/${ROWS}`;
  const version = frameworkVersion();
  const manifest = {
    name: ROWS,
    version: '1.0.0',
    type: 'module',
    sideEffects: false,
    exports: {
      './package.json': { default: './package.json' },
      './rows': { types: './types/rows.d.ts', default: './fesm2022/rows.mjs' },
    },
    peerDependencies: { '@angular/core': version },
  };
  return {
    [`${at}/package.json`]: `${JSON.stringify(manifest, null, 2)}\n`,
    [`${at}/fesm2022/rows.mjs`]: rows(version),
    [`${at}/types/rows.d.ts`]: ROWS_TYPES,
  };
}

/**
 * A new project with the invented package installed and the framework's packages linked beside
 * it. Removed by `removeProject` of `tiny-package.ts`, which unlinks the same packages first.
 */
export const rowsProject = (): string => tempProject([...STARTED, ...BESIDE], packageFiles());
