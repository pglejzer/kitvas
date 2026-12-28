// How a class takes the value of a form's control, read from its code: as an accessor, by methods of
// its own, or from the form's directive on its element, a plain field of the page.

import type { IrComponent } from '../../../ir.ts';
import { FORM_CONTROL } from '../needs.ts';
import { definitionIn, type Shaped } from './rewrite.ts';
import { ID } from './script.ts';

/** The framework's directive of a form's value given alone (`[ngModel]`). */
export const FORM_DIRECTIVE = 'NgModel';

/**
 * Whether a class (`chain[0]`, then each class it extends) takes the value of a form's control: it
 * has the methods the framework writes the value by and hears it by, whichever way it is named to
 * the framework (a provider, a constant that holds one, or its own code).
 */
export const takesFormValue = (chain: Shaped[]): boolean =>
  ['writeValue', 'registerOnChange'].every(
    (name) => definitionIn(chain, name, ['method', 'field']) !== undefined,
  );

/** An ask for the form control on the element: injected, or a dependency its factory lists. */
const ASKS = new RegExp(
  String.raw`(?:\binject\(|\btoken:)\s*(?:${ID}\.)?${FORM_CONTROL}(?![\w$])`,
  'u',
);

/** The tags whose value the class runtime gives a form's directive (`fielded`). */
const FIELDS = new Set(['input', 'textarea']);

/**
 * Whether `component`, whose class is `chain`, stands on a plain field and asks for the form's
 * directive there: the field takes the form's value, and its class hears of it from that directive.
 */
export const asksFormControl = ({ host }: IrComponent, chain: Shaped[]): boolean =>
  host.tags.some((tag) => FIELDS.has(tag)) &&
  !takesFormValue(chain) &&
  chain.some(({ code }) => ASKS.test(code));
