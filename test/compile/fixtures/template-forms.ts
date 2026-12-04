// Template forms the front end reads that draw nothing where they stand at rest: an outlet with a
// context whose template is a value the class is given (an input map read by a key, a member's
// field), and a container of a column's definition that holds only the templates of its cells.
// Shared by the tests of the front end and of the copy. The package and its classes are invented.

import { declaration, drawn, packageOf } from '../helpers/inline-package.ts';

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

export const FORMS = packageOf(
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
  ],
  ['TinyStepHead', 'TinyHeadCellDef', 'TinyCellDef', 'TinyColumnDef', 'TinyTextColumn'],
);
