// The Chat tab's small rules (spec 4d, goal 2; plan 17, task B; moved out of `ai.ts` in plan
// 18): how a request names its elements, which elements Ask again keeps, and when a variant can
// be tried. Pure.

import type { StructureEntry } from '../../../../src/studio/api/edit/structure-schemas.ts';
import type { TreeNode } from '../../../channel/edit-protocol.ts';
import { elementName } from '../history/changes.ts';
import { layerName, sectionLabel } from '../layers/names.ts';
import type { EditorState } from '../store.ts';
import type { ElementView } from './variants.ts';

/** The longest layer name a request's line shows. */
const MAX_NAME = 40;

/**
 * A section's root is named by its section; an element by the text written in it, else as its Layers
 * row, never by the page's text of it, which glues every text it draws (a chart's axis labels); one
 * the tree lacks by the id's parts (`Hero / Button`).
 */
export function namesOf(state: Pick<EditorState, 'tree' | 'structure'>): (id: string) => string {
  const nodes = new Map(state.tree.map((node) => [node.id, node]));
  const entries = new Map(
    state.structure?.elements.map((entry): [string, StructureEntry] => [entry.id, entry]),
  );
  const sections = new Map(
    state.structure?.sections.map((section) => [section.element, section.id]),
  );
  return (id) => {
    const node = nodes.get(id);
    const section = sections.get(id);
    const entry = entries.get(id);
    const name = section ? sectionLabel(section) : node && (entry?.text ?? layerName(entry, node));
    if (!name) return elementName(id);
    return name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name;
  };
}

/** Whether an element is in the draft now; until the tree is read, every one counts as there. */
export function presenceOf(tree: readonly TreeNode[]): (id: string) => boolean {
  if (tree.length === 0) return () => true;
  const ids = new Set(tree.map((node) => node.id));
  return (id) => ids.has(id);
}

/** Why no variant can be tried now (a text key); `null` when one can. */
export function blockedOf(state: Pick<EditorState, 'on' | 'viewing'>): string | null {
  if (state.viewing !== null) return 'ai.blocked.viewing';
  return state.on ? null : 'ai.blocked.edit';
}

/** An inspect answer that is not one: a 404 or 400 is an element not in the draft now. */
export const missing = (status: number): ElementView =>
  status === 404 || status === 400 ? 'gone' : 'unread';
