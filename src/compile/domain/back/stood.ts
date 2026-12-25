// The copy's code of an example the run held whole: its original is everything the run stood, the
// parts it stood in with what each held, so the copy stands in the copies of the same parts, each
// holding what the run's mount gave it (`wrapped` of `mount.ts`), in the copy's form.

import type { IrComponent } from '../ir.ts';
import { onNamed, placedIn } from './in-place.ts';
import { heldIn, standsIn, upOf } from './mount.ts';
import type { Catalog } from './names.ts';
import { otherForms, propNames, slotProp } from './names.ts';
import { asks, partsGiven, partsHeld } from './parts-given.ts';
import { columnsGiven, holdsCell, rowsWritten, standsAs, tagAround, withProps } from './rows.ts';

/** Each of `values`, a script literal by input, as a prop of the copy of `part`. */
export const propsOf = (part: IrComponent, values: Record<string, string>): string => {
  const names = propNames(part);
  return Object.entries(values)
    .map(([input, value]) => ` ${names.get(input) ?? input}={${value}}`)
    .join('');
};

/**
 * The props of a part an example stands in, or of a component that holds the parts it is given, as
 * the run's mount gives them: the input its class throws without when it starts (`stand.starts`),
 * with its value, and each input that takes a component of the package (`stand.refers`), given the
 * copy of that component, which stands after the example (the class runtime gives the input the
 * instance of the copy drawn there).
 */
export const startProps = (part: IrComponent): string =>
  propsOf(part, { ...part.stand.starts, ...part.stand.refers });

/**
 * The list a parent draws a part for each item of from a definition, as the run's mount feeds it
 * (`fedOf` of `mount.ts`), in the copy's form: `texts`, the texts of the parts it holds, in the prop
 * the list is given by. Its class counts its parts by the list, and the class runtime gives each
 * part its item. Nothing for any other, and for a container that draws rows: it holds them written
 * out.
 */
export const listProp = (part: IrComponent, texts: string[]): string => {
  const { defines } = part.stand;
  return defines === undefined || defines.rows !== undefined
    ? ''
    : propsOf(part, { [defines.data]: JSON.stringify(texts) });
};

/**
 * The copy of each other form of the component (`otherForms`), holding nothing: given the tag of
 * that form when it is another, and each attribute that chooses it.
 */
function alikeOf(component: IrComponent): string {
  const [own = 'div'] = component.host.tags;
  return otherForms(component)
    .map(({ tag, attributes }) => {
      const given = attributes.map(([name, value]) => ` ${name}=${JSON.stringify(value)}`);
      const tagged = tag === own ? '' : ` tag=${JSON.stringify(tag)}`;
      return `<${component.name}${tagged}${given.join('')} />`;
    })
    .join('');
}

/**
 * `element`, the code of an example of `component` the run held whole, standing in the parts its
 * mount stands in (`standsIn`), the part that may hold it when it stands alone or draws it from a definition (`heldIn`), with the
 * components the code names beside its own. Null when it stands in none. Each part is given the
 * list its definition draws from (`listProp`), what
 * it starts with and the components its inputs take, which stand after it all (`startProps`), the
 * first also true in the input that shows the example (`stand.shownWhen`). As in the run, a part
 * holds the one it cannot start without (`requires`) unless that is the one inside it, the example
 * stands beside one of each of its other forms in place of that (`alikeOf`), and what a definition
 * draws, or that definition itself, stands once for each item of the list the run feeds the part
 * (`partsGiven`). A part holds
 * the one inside it in the named slot whose selection asks for it (`asks`), or in the slot of the
 * template it draws what it holds from (`stand.named`), in the parts the element around that
 * template's outlet holds (`onNamed`), the others it is made of in theirs
 * (`partsHeld`), else as its content. A container that draws rows from definitions
 * holds its rows written out, the one inside in its place (`rowsWritten`); its column draws nothing
 * in a copy, so a cell stands in none, and one that stands for the column stands as the cells it
 * gives (`standsAs`), given the column's name. Around an example whose own element, of `tag`, HTML keeps
 * only in a table, each part stands in the table part it has (`tagAround`), as in the run, and one
 * that draws its content in a table part holds the parts between (`placedIn`).
 * `before`: the code of what it stands behind in the part it stands in first, as the run stood it
 * (`fillerOf` of `mount/filler.ts`).
 */
export function stoodIn(
  component: IrComponent,
  element: string,
  tag: string,
  all: ReadonlyMap<string, IrComponent>,
  catalog: Catalog,
  before: string,
): { code: string; imports: string[] } | null {
  const held = heldIn(component, all);
  const around = standsIn(held, all);
  if (around.length === 0) return null;
  const beside = [...new Set(around.flatMap((part) => Object.values(part.stand.refers ?? {})))];
  const named: string[] = [];
  // One that stands for a column is given, as in the run, the column's name.
  const fed = component.stand.asColumn ? propsOf(component, columnsGiven(component, all)) : '';
  const like = standsAs(component, tag);
  let stood = `${before}${placedIn(around[0], like, withProps(element, fed), all)}`;
  let below = held;
  for (const part of around) {
    if (holdsCell(part, all, below.name)) continue;
    const first = below === held;
    const texts = partsGiven(part, all)?.texts ?? [];
    const { defines } = part.stand;
    // The part draws the template of its definition, the one inside it, as it draws its parts.
    const itself = defines?.rows === undefined && defines?.definition === below.name;
    // A part it only takes from (`stand.around`) draws no definition of the one inside it.
    const up = upOf(below, all);
    if ((up?.part === part && up.definition) || itself) stood = stood.repeat(texts.length);
    const table = tagAround(part, like);
    const tagged = table === (part.host.tags[0] ?? 'div') ? '' : ` tag=${JSON.stringify(table)}`;
    const rows = rowsWritten(part, all, catalog, texts, table, { name: below.name, code: stood });
    const made = partsHeld(part, all);
    const asked = part.slots.find((one) =>
      one.select === null
        ? one.template !== undefined && one.template === part.stand.named
        : asks(one.select, below),
    )?.name;
    // The others the part is made of stand beside the one inside it, each in its own slot.
    const filled: [string, string][] = made.some((one) => one.part.name === below.name)
      ? made.map((one): [string, string] => [
          one.slot,
          one.part.name === below.name ? '' : one.part.name,
        ])
      : asked
        ? [[asked, '']]
        : [];
    const slots = filled.map(
      ([slot, other]) =>
        ` ${slotProp(slot)}={${other === '' ? onNamed(part, stood) : `<${other} />`}}`,
    );
    const others = filled.flatMap(([, other]) => (other === '' ? [] : [other]));
    const forms = first ? alikeOf(component) : '';
    const required = forms === '' ? all.get(part.stand.requires ?? '')?.name : undefined;
    const needs = required === undefined || required === below.name ? [] : [required];
    // The part it stands in first shows it once the input that shows it is true, as in the run.
    const shows = first ? component.stand.shownWhen : undefined;
    const shown = shows === undefined ? '' : ` ${propNames(part).get(shows) ?? shows}`;
    const given = `${listProp(part, texts)}${startProps(part)}`;
    const props = `${tagged}${given}${shown}${rows?.props ?? ''}${slots.join('')}`;
    const content = rows?.children.code ?? (slots.length > 0 ? '' : stood);
    const inside = `${needs.map((one) => `<${one} />`).join('')}${content}${forms}`;
    stood =
      inside === '' ? `<${part.name}${props} />` : `<${part.name}${props}>${inside}</${part.name}>`;
    named.push(part.name, ...(rows?.imports ?? []), ...others, ...needs);
    below = part;
  }
  return {
    code: `${stood}${beside.map((one) => `<${one} />`).join('')}`,
    imports: [...named, ...beside],
  };
}
