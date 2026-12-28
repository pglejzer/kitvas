// The component whose own template draws a part, which the run holds that part's example in, and
// what of the example that template passes on to the part.

import type { IrComponent } from '../../ir.ts';
import { placesOf } from '../../ir-walk.ts';
import { label } from '../names.ts';
import { asks } from '../parts-given.ts';

/** What an example of a component sets, and the host tag it is drawn with (null: its first). */
export type Setting = { values: Record<string, string | boolean>; tag: string | null };

/** What the template of `view` binds where it draws `component`; undefined when it never does. */
function boundIn(view: IrComponent, component: IrComponent) {
  const drawn = [...placesOf(view).keys()].flatMap((node) =>
    node.kind === 'component' && node.name === component.name ? [node.bound] : [],
  );
  return drawn.length === 0 ? undefined : drawn.flat();
}

/** The first other component of the package whose own template draws or writes `component`. */
const drawnIn = (
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent | undefined =>
  all.get(component.stand.view ?? '') ??
  [...all.values()].find(
    (other) => other.name !== component.name && boundIn(other, component) !== undefined,
  );

/** The fields `component`'s view shows as they are: as text, or as what an element holds. */
const shownBy = (component: IrComponent): Set<string> =>
  new Set(
    [...placesOf(component).keys()]
      .flatMap((node) => {
        if (node.kind === 'value') return [node.expr];
        if (node.kind !== 'element') return [];
        return node.bound.flatMap(({ name, value }) => (name === 'innerHTML' ? [value] : []));
      })
      .flatMap((expr) => (expr.kind === 'member' ? [expr.name] : [])),
  );

/**
 * The service that draws the view an example of `component` is held in, the object it takes given
 * the component's name in each member that takes a text or a template (`texts`) and that the
 * component shows: a dialog given no title draws none of its title's part.
 */
export function givenTexts(
  service: NonNullable<IrComponent['stand']['service']>,
  component: IrComponent,
): NonNullable<IrComponent['stand']['service']> {
  const shown = shownBy(component);
  const texts = (service.texts ?? []).filter((name) => shown.has(name));
  if (texts.length === 0) return service;
  const set = Object.fromEntries(texts.map((name) => [name, label(component.name)] as const));
  return { ...service, set: { ...service.set, ...set } };
}

/**
 * The part `component` stands in, when only that part's own template ever draws it: no slot of the
 * part takes it where it stands inside the part's element.
 */
export function onlyDrawnIn(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent | undefined {
  const part = all.get(component.stand.inside ?? '');
  if (part === undefined || boundIn(part, component) === undefined) return undefined;
  const { slots, stand } = part;
  const takes = slots.some(({ select, template }) =>
    select === null ? template === undefined || template === stand.named : asks(select, component),
  );
  return takes ? undefined : part;
}

/**
 * That part (`onlyDrawnIn`) given the list that makes it draw `component` (`stand.items`), as what
 * its class starts with; undefined for one that draws it for no such list.
 */
function listedIn(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): IrComponent | undefined {
  const part = onlyDrawnIn(component, all);
  if (part?.stand.items === undefined) return undefined;
  const { stand } = part;
  return { ...part, stand: { ...stand, starts: { ...stand.starts, ...stand.items } } };
}

/**
 * What `view` is given to draw `component`, a part its template draws, as `setting` sets it: each
 * value, by the input of the view the template binds it from. Null when it cannot be: a value the
 * template binds from no input of the view, another tag, or a view a service draws, which takes no
 * inputs.
 */
export function passedTo(
  view: IrComponent,
  component: IrComponent,
  setting: Setting | undefined,
): Setting['values'] | null {
  if (setting?.tag !== null || view.stand.service !== undefined) return null;
  const bound = boundIn(view, component) ?? [];
  const passed: Setting['values'] = {};
  for (const [member, value] of Object.entries(setting.values)) {
    const source = component.props.find(({ name }) => name === member)?.source;
    const from = bound.find(({ target, name }) => target === 'property' && name === source)?.value;
    if (from?.kind !== 'read' || from.from !== 'prop') return null;
    passed[from.name] = value;
  }
  return passed;
}

/**
 * The component the run holds the examples of `component` in, with what it is given to draw one as
 * a setting sets it (`passedTo`): for one that stands `alone`, the component whose template draws
 * it (`drawnIn`), else the part it stands in, given a list (`listedIn`). A component such a part
 * draws for each item of its list is held in that part in turn: alone, it is given no item.
 * Undefined when none holds it.
 */
export function heldBy(
  component: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
  alone: boolean,
): { view: IrComponent; given: (setting?: Setting) => Setting['values'] | null } | undefined {
  const view = alone ? drawnIn(component, all) : listedIn(component, all);
  if (view === undefined) return undefined;
  const given = (setting?: Setting) => passedTo(view, component, setting);
  const part = alone ? listedIn(view, all) : undefined;
  if (part === undefined) return { view, given };
  return {
    view: part,
    given: (setting) => {
      const values = given(setting);
      return values && passedTo(part, view, { values, tag: null });
    },
  };
}
