// Template forms the front end reads that draw nothing where they stand at rest: an outlet with a
// context whose template is a value the class is given (an input map read by a key, a member's
// field), a container of a column's definition that holds only the templates of its cells, and a
// template a base package's directive hands on to a portal, attached elsewhere once open. Beside
// it, a template a base package's directive makes its view of in place. Shared by the tests of the
// front end and of the copy. The packages and their classes are invented.

import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import { declaration, drawn, modulesOf, packageOf } from '../helpers/inline-package.ts';
import { parser } from '../helpers/tiny-ir.ts';

/** A definition: a directive that takes the template it stands on. */
const definition = (name: string, attribute: string): string =>
  declaration(
    `class ${name}`,
    'Directive',
    [`selector: "[${attribute}]"`],
    ['template = inject(TemplateRef);'],
  );

/** A content query by its field and what it asks for. */
const query = (field: string, asked: string): string =>
  `{ propertyName: "${field}", first: true, predicate: ${asked}, descendants: true }`;

/**
 * The base package: a directive that hands the template it stands on to a portal, and one that
 * makes the view of its template on its own container while its input is true.
 */
const OVERLAYS = modulesOf('wd-overlays', {
  'wd-overlays.mjs': [
    declaration(
      'class TinyAttachedPanel',
      'Directive',
      [
        'selector: "[wd-attached-panel], [wdAttachedPanel]"',
        'inputs: { open: ["wdAttachedPanelOpen", "open"], width: ["wdAttachedPanelWidth", "width"] }',
        'outputs: { detach: "detach" }',
      ],
      [
        '_template = inject(TemplateRef);',
        '_viewContainer = inject(ViewContainerRef);',
        '_portal = new TinyTemplatePortal(this._template, this._viewContainer);',
        'open = false;',
        'width = 0;',
      ],
    ),
    declaration(
      'class TinyShowWhen',
      'Directive',
      ['selector: "[wdShowWhen]"', 'inputs: { wdShowWhen: "wdShowWhen" }'],
      [
        '_template = inject(TemplateRef);',
        '_viewContainer = inject(ViewContainerRef);',
        'set wdShowWhen(shown) {',
        '  if (shown) this._viewContainer.createEmbeddedView(this._template);',
        '  else this._viewContainer.clear();',
        '}',
      ],
    ),
    'export { TinyAttachedPanel, TinyShowWhen };',
    '',
  ].join('\n'),
});

const FORMS = packageOf(
  '@tiny/forms',
  [
    declaration(
      'class TinyStepHead',
      'Component',
      [
        ...drawn(
          'wd-step-head',
          [
            '<span class="wd-step-head__icon">',
            '<ng-container [ngTemplateOutlet]="icons[state]" [ngTemplateOutletContext]="{ index, active }"></ng-container>',
            '</span>',
            '<span class="wd-step-head__label">',
            '@if (label) {<ng-container [ngTemplateOutletContext]="{ index }" [ngTemplateOutlet]="label.template"></ng-container>}',
            '</span>',
          ].join(''),
        ),
        'inputs: { icons: "icons", state: "state", index: "index", active: "active", label: "label" }',
      ],
      ['icons = {};', "state = 'number';", 'index = 0;', 'active = false;', 'label = null;'],
    ),
    definition('TinyHeadCellDef', 'wdHeadCellDef'),
    definition('TinyCellDef', 'wdCellDef'),
    declaration(
      'class TinyColumnDef',
      'Directive',
      [
        'selector: "[wdColumnDef]"',
        'inputs: { name: ["wdColumnDef", "name"] }',
        `queries: [${query('cell', 'TinyCellDef')}, ${query('headCell', 'TinyHeadCellDef')}]`,
      ],
      ['name;'],
    ),
    declaration(
      'class TinyTextColumn',
      'Component',
      [
        ...drawn(
          'wd-text-column',
          [
            '<ng-container wdColumnDef>',
            '<th class="wd-head-cell" *wdHeadCellDef>{{ heading }}</th>',
            '<td class="wd-cell" *wdCellDef="let row">{{ row }}</td>',
            '</ng-container>',
          ].join(''),
        ),
        'inputs: { heading: "heading" }',
      ],
      ["heading = '';"],
    ),
    declaration(
      'class TinyPick',
      'Component',
      [
        ...drawn(
          'wd-pick',
          [
            '<div class="wd-pick__trigger"><span class="wd-pick__value">{{ placeholder }}</span></div>',
            '<ng-template wd-attached-panel wdAttachedPanelHasBackdrop [wdAttachedPanelOpen]="panelOpen" [wdAttachedPanelWidth]="_width" (detach)="close()">',
            '<div #panel role="listbox" class="wd-pick__panel" [class]="panelClass" [attr.aria-label]="_label()"><ng-content></ng-content></div>',
            '</ng-template>',
          ].join(''),
        ),
        'inputs: { placeholder: "placeholder", panelClass: "panelClass" }',
      ],
      ["placeholder = '';", "panelClass = '';", 'panelOpen = false;', '_width = 0;'],
    ),
    declaration(
      'class TinyShown',
      'Component',
      [
        ...drawn(
          'wd-shown',
          '<ng-template [wdShowWhen]="shown"><b class="wd-shown__text">Shown</b></ng-template>',
        ),
        'inputs: { shown: "shown" }',
      ],
      ['shown = false;'],
    ),
    declaration(
      'class TinyGuess',
      'Component',
      [
        ...drawn(
          'wd-guess',
          '<ng-template [wdNowhere]="shown"><b class="wd-guess__text">Guess</b></ng-template>',
        ),
        'inputs: { shown: "shown" }',
      ],
      ['shown = false;'],
    ),
  ],
  [
    'TinyStepHead',
    'TinyHeadCellDef',
    'TinyCellDef',
    'TinyColumnDef',
    'TinyTextColumn',
    'TinyPick',
    'TinyShown',
    'TinyGuess',
  ],
);

/** The IR the front end reads from the package, with its base. */
export const FORMS_IR = angularPackage.ir({ source: FORMS, bases: [OVERLAYS] }, parser);
