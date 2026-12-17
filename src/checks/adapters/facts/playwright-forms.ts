// The `forms` pass of a visit, after `press`: each form is filled as its fields show, and the
// browser is asked which fields it refuses. A field whose placeholder shows a format (`yyyy-mm-dd`,
// `mm/dd/yyyy`, `12345`) gets a value in that format, with a digit for each letter: what a person
// types when the field asks for it. The value is set on the field itself and its own value is put
// back after, so no event runs: nothing is typed, no key is pressed, nothing is sent. The browser is
// asked through `validity`, which fires no `invalid` event. Password, file and search fields are
// left alone (a search belongs to the press pass), and so is a field whose placeholder shows no
// format: nothing says what a person would type there.
//
// The functions passed to `page.evaluate` use nothing from this module.

import { FORM_CAP, FORM_FIELD_CAP, type PageFacts, type Refusal } from '../../domain/page/facts.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';
import { describeControl } from './playwright-states.ts';

type Page = import('playwright-core').Page;

/** The fields the browser refuses, and how many forms the caps left out. */
export type FormsRead = { refused: PageFacts['refused']; left: number };
type Asked = { refused: { node: number; constraint: Refusal }[]; left: number };

/**
 * Runs in the page: fills the visible forms in document order, at most `forms` of them and
 * `fields` fields in all, and gives each filled field the browser refuses with its first broken
 * constraint. A form whose fields would pass the field cap is left out whole.
 */
function askForms({ forms, fields }: { forms: number; fields: number }): Asked {
  const tools = (window as unknown as FactsWindow).__KITVAS_TOOLS__;
  if (tools === undefined) throw new Error('the forms pass needs the facts walk');
  const LEFT_ALONE = new Set(['password', 'file', 'search', 'hidden', 'checkbox', 'radio']);
  // Letters of a date or time format, digits and their separators; at least one letter or digit.
  // `mmm` and `ddd` stand for the name of a month or a day, so digits are not what a person types.
  const FORMAT = /^(?!.*(?:mmm|ddd))(?=.*[0-9ymdhs])[-0-9ymdhs/.: ]+$/i;
  const fillable = (field: Element): field is HTMLInputElement =>
    field instanceof HTMLInputElement &&
    !LEFT_ALONE.has(field.type) &&
    !field.disabled &&
    !field.readOnly &&
    tools.index(field) !== -1 &&
    !tools.hidden(field) &&
    FORMAT.test(field.placeholder.trim());
  const brokenOf = (validity: ValidityState): Refusal | null => {
    if (validity.valueMissing) return 'required';
    if (validity.typeMismatch || validity.badInput) return 'type';
    if (validity.patternMismatch) return 'pattern';
    if (validity.rangeUnderflow) return 'min';
    if (validity.rangeOverflow) return 'max';
    if (validity.stepMismatch) return 'step';
    if (validity.tooLong || validity.tooShort) return 'length';
    return null;
  };
  const refused: Asked['refused'] = [];
  let filled = 0;
  let used = 0;
  let left = 0;
  for (const form of Array.from(document.forms)) {
    const inputs = Array.from(form.elements).filter(fillable);
    if (inputs.length === 0) continue;
    if (filled === forms || used + inputs.length > fields) {
      left += 1;
      continue;
    }
    filled += 1;
    used += inputs.length;
    for (const input of inputs) {
      const was = input.value;
      input.value = input.placeholder.trim().replace(/[ymdhs]/gi, '1');
      const constraint = brokenOf(input.validity);
      input.value = was;
      if (constraint !== null) refused.push({ node: tools.index(input), constraint });
    }
  }
  return { refused, left };
}

/** Runs in the page: the walked element at this index; undefined when it is gone. */
function nodeAt(at: number): Element | undefined {
  return (window as unknown as FactsWindow).__KITVAS_NODES__?.[at];
}

/** The fields the browser refuses once their forms are filled, named as a person reads them. */
export async function formsPass(page: Page): Promise<FormsRead> {
  const asked = await page.evaluate(askForms, { forms: FORM_CAP, fields: FORM_FIELD_CAP });
  const refused: FormsRead['refused'] = [];
  for (const { node, constraint } of asked.refused) {
    const handle = await page.evaluateHandle(nodeAt, node);
    const element = handle.asElement();
    const name = element === null ? '' : (await element.evaluate(describeControl)).name;
    await handle.dispose();
    refused.push({ node, name, constraint });
  }
  return { refused, left: asked.left };
}
