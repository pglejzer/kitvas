// Rules: ui-tables. A word a line break cuts in two, and a table column that is far wider than its
// text beside one squeezed to a few words a line. Both run at every width visit.

import type { RawFinding } from '../findings/finding.ts';
import { UI_BROKEN_WORD, UI_SQUEEZED_COLUMN } from '../guidelines/ui-tables.ts';
import type { FactNode } from '../page/facts.ts';
import { ancestorsOf } from './geometry.ts';
import type { VisitRule } from './types.ts';
import { ruleFinding } from './types.ts';

const brokenWord: VisitRule = {
  id: UI_BROKEN_WORD.id,
  run(input) {
    const found: RawFinding[] = [];
    input.facts.nodes.forEach((node, index) => {
      const word = node.text?.broken ?? null;
      if (node.hidden || word === null) return;
      found.push(
        ruleFinding(input, {
          rule: UI_BROKEN_WORD.id,
          severity: 'review',
          node: index,
          message: { key: `checkRule.${UI_BROKEN_WORD.key}`, params: {} },
          hint: { key: `checkHint.${UI_BROKEN_WORD.key}`, params: { word } },
          // The draft's layout gives the text its width, also in a kit component.
          kit: 'keep',
        }),
      );
    });
    return found;
  },
};

type Cell = { node: FactNode; text: NonNullable<FactNode['text']> };

const squeezedColumn: VisitRule = {
  id: UI_SQUEEZED_COLUMN.id,
  run(input) {
    const { wideFactor, charWidth, minLines, maxChars } = UI_SQUEEZED_COLUMN.thresholds;
    const { nodes } = input.facts;
    // The cells of each table, grouped by their left edge into columns.
    const tables = new Map<number, Map<number, Cell[]>>();
    nodes.forEach((node, index) => {
      if (node.hidden || node.text === null || (node.tag !== 'td' && node.tag !== 'th')) return;
      const table = ancestorsOf(input.facts, index).find((at) => nodes[at]?.tag === 'table');
      if (table === undefined) return;
      const columns = tables.get(table) ?? new Map<number, Cell[]>();
      const edge = Math.round(node.box[0]);
      columns.set(edge, [...(columns.get(edge) ?? []), { node, text: node.text }]);
      tables.set(table, columns);
    });
    const found: RawFinding[] = [];
    for (const [table, columns] of tables) {
      const all = [...columns.values()];
      const wide = all.some((cells) => {
        const width = Math.max(...cells.map((cell) => cell.node.box[2]));
        const longest = Math.max(
          ...cells.map((cell) => cell.text.longest * charWidth * cell.node.style.fontSize),
        );
        return width > wideFactor * longest;
      });
      const squeezed = all.some((cells) => {
        const few = cells.filter(
          (cell) => cell.text.lines >= minLines && cell.text.longest < maxChars,
        );
        return few.length * 2 >= cells.length;
      });
      if (!wide || !squeezed) continue;
      found.push(
        ruleFinding(input, {
          rule: UI_SQUEEZED_COLUMN.id,
          severity: 'review',
          node: table,
          message: { key: `checkRule.${UI_SQUEEZED_COLUMN.key}`, params: {} },
          hint: { key: `checkHint.${UI_SQUEEZED_COLUMN.key}`, params: {} },
          kit: 'keep',
        }),
      );
    }
    return found;
  },
};

export const UI_TABLES_RULES: VisitRule[] = [brokenWord, squeezedColumn];
