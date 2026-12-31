// Rules: ui-edges. What the parts of a page share or must show: the left edge of the sections'
// text, sticky bars that meet, rows that show no scrollbar, a divider a person can see. All of them
// are `review`; `DEEP_WIDTH_RULE_IDS` names those that run at every width visit.

import type { RawFinding } from '../findings/finding.ts';
import {
  UI_BROWSER_SCROLLBAR,
  UI_FAINT_DIVIDER,
  UI_FRAME_ON_EDGE,
  UI_HOVER_PAST_LINES,
  UI_SECTION_EDGES,
  UI_STICKY_GAP,
} from '../guidelines/ui-edges.ts';
import { NON_TEXT_TYPES } from '../guidelines/ux-forms.ts';
import type { FactNode } from '../page/facts.ts';
import { contrast } from './colour.ts';
import { ancestorsOf, cuesOf, frameOf, hasFill } from './geometry.ts';
import type { VisitRule } from './types.ts';
import { ruleFinding } from './types.ts';

const sectionEdges: VisitRule = {
  id: UI_SECTION_EDGES.id,
  run(input) {
    const { minSections, minOffset, slack } = UI_SECTION_EDGES.thresholds;
    const { nodes } = input.facts;
    // The sections' level: the nodes of the root, or of the one wrapper that holds them all.
    const visible = (parent: number): number[] =>
      nodes.flatMap((node, index) => (node.parent === parent && !node.hidden ? [index] : []));
    let level = visible(-1);
    while (level.length === 1) {
      const inside = visible(level[0] ?? -1);
      if (inside.length === 0) break;
      level = inside;
    }
    // A section runs the page's width and is not page chrome; columns side by side are not compared.
    const widest = Math.max(0, ...level.map((at) => nodes[at]?.box[2] ?? 0));
    const chrome = new Set(['header', 'footer', 'nav']);
    const landmarks = new Set(['banner', 'contentinfo', 'navigation']);
    const sections = new Set(
      level.filter((at) => {
        const node = nodes[at];
        if (node === undefined || chrome.has(node.tag)) return false;
        if (node.landmark !== null && landmarks.has(node.landmark)) return false;
        return node.box[2] >= widest - slack;
      }),
    );
    // Its edge is the smallest left of its text that is not centred.
    const edges = new Map<number, number>();
    nodes.forEach((node, index) => {
      if (node.hidden || node.text === null || node.style.textAlign === 'center') return;
      const section = [index, ...ancestorsOf(input.facts, index)].find((at) => sections.has(at));
      if (section === undefined) return;
      const left = Math.round(node.text.range[0]);
      edges.set(section, Math.min(edges.get(section) ?? left, left));
    });
    // A filled or framed box is where a person sees its section's content start; a band from edge
    // to edge is the section's ground.
    const width = input.facts.viewport[0];
    nodes.forEach((node, index) => {
      const cues = cuesOf(input.facts, index);
      if (cues === null || (!cues.border && !cues.shadow && !cues.fill)) return;
      if (node.box[0] <= slack && node.box[0] + node.box[2] >= width - slack) return;
      const section = ancestorsOf(input.facts, index).find((at) => sections.has(at));
      if (section === undefined || !edges.has(section)) return;
      const left = Math.round(node.box[0]);
      edges.set(section, Math.min(edges.get(section) ?? left, left));
    });
    if (edges.size < minSections) return [];
    const counts = new Map<number, number>();
    for (const edge of edges.values()) counts.set(edge, (counts.get(edge) ?? 0) + 1);
    // The edge most sections share; the smaller one when two are shared by as many.
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const [usual, shared] = ranked[0] ?? [0, 0];
    if (shared < 2) return [];
    const found: RawFinding[] = [];
    for (const [section, edge] of edges) {
      if (Math.abs(edge - usual) < minOffset) continue;
      found.push(
        ruleFinding(input, {
          rule: UI_SECTION_EDGES.id,
          severity: 'review',
          node: section,
          message: { key: `checkRule.${UI_SECTION_EDGES.key}`, params: {} },
          hint: { key: `checkHint.${UI_SECTION_EDGES.key}`, params: { edge, usual } },
          kit: 'keep',
        }),
      );
    }
    return found;
  },
};

const stickyGap: VisitRule = {
  id: UI_STICKY_GAP.id,
  run(input) {
    const { minGap, maxGap } = UI_STICKY_GAP.thresholds;
    const bars = input.facts.fixed.filter((bar) => bar.edge !== 'bottom');
    const found: RawFinding[] = [];
    for (const bar of bars) {
      // A bar is wide: a side column and a round button are not bars.
      const box = input.facts.nodes[bar.node]?.box;
      if (box === undefined || box[2] <= box[3]) continue;
      const above = bars.filter((other) => other.top < bar.top);
      if (above.length === 0) continue;
      // Content scrolls through the gap only when the bar's own block holds some under it, across
      // its width: a short column beside the content has none.
      const { nodes } = input.facts;
      const block = nodes[bar.node]?.parent ?? -1;
      const passes = nodes.some((other, index) => {
        if (index === bar.node || other.hidden || other.box[1] < box[1]) return false;
        if (other.box[0] >= box[0] + box[2] || other.box[0] + other.box[2] <= box[0]) return false;
        const up = ancestorsOf(input.facts, index);
        return !up.includes(bar.node) && (block < 0 || up.includes(block));
      });
      if (!passes) continue;
      const bottom = Math.max(...above.map((other) => other.top + other.height));
      const gap = bar.top - bottom;
      if (gap <= minGap || gap > maxGap) continue;
      found.push(
        ruleFinding(input, {
          rule: UI_STICKY_GAP.id,
          severity: 'review',
          node: bar.node,
          message: { key: `checkRule.${UI_STICKY_GAP.key}`, params: {} },
          hint: { key: `checkHint.${UI_STICKY_GAP.key}`, params: { gap: Math.round(gap) } },
          kit: 'keep',
        }),
      );
    }
    return found;
  },
};

const browserScrollbar: VisitRule = {
  id: UI_BROWSER_SCROLLBAR.id,
  run(input) {
    const { maxHeight, minActions, tolerance } = UI_BROWSER_SCROLLBAR.thresholds;
    const { nodes } = input.facts;
    return nodes.flatMap((row, index) => {
      if (row.hidden || row.scrollbarOver === null || row.scrollbarOver <= tolerance) return [];
      if (row.box[3] > maxHeight) return [];
      const held = [row, ...nodes.filter((_, at) => ancestorsOf(input.facts, at).includes(index))];
      const content = held.some(
        ({ tag, field }) =>
          tag === 'table' ||
          tag === 'pre' ||
          (field !== null && !NON_TEXT_TYPES.includes(field.type) && field.type !== 'select'),
      );
      const actions = held.filter((one) => one.action !== null || one.role === 'tab');
      if (content || actions.length < minActions) return [];
      return [
        ruleFinding(input, {
          rule: UI_BROWSER_SCROLLBAR.id,
          severity: 'review',
          node: index,
          message: { key: `checkRule.${UI_BROWSER_SCROLLBAR.key}`, params: {} },
          hint: { key: `checkHint.${UI_BROWSER_SCROLLBAR.key}`, params: {} },
          kit: 'keep',
        }),
      ];
    });
  },
};

/** Roles of a row of choices: the box of one is the track that the mark of the chosen part lies in. */
const CHOICE: ReadonlySet<string> = new Set(['radiogroup', 'tablist']);

const frameOnEdge: VisitRule = {
  id: UI_FRAME_ON_EDGE.id,
  run(input) {
    // A skeleton bar is a stand-in the loaded content replaces; its gap says nothing about the design.
    if (input.stateKind === 'loading') return [];
    const { maxGap } = UI_FRAME_ON_EDGE.thresholds;
    const { nodes } = input.facts;
    const found: RawFinding[] = [];
    nodes.forEach((frame, index) => {
      // A part inside an element's own markup (a kit component's) is placed by that element, not the draft.
      if (!frame.ownKs || frameOf(input.facts, index) === null) return;
      const [left, top, width, height] = frame.box;
      for (const [at, ground] of nodes.entries()) {
        if (at === index || ground.hidden) continue;
        if (!hasFill(input.facts, at) && !ground.style.backgroundImage && !ground.style.layer) {
          continue;
        }
        const [gLeft, gTop, gWidth, gHeight] = ground.box;
        if (gLeft > left || gLeft + gWidth < left + width || gWidth <= width + maxGap) continue;
        if (ancestorsOf(input.facts, at).includes(index)) continue;
        if (CHOICE.has(ground.role ?? '') && ancestorsOf(input.facts, index).includes(at)) continue;
        // An edge where another node of the same fill, across the frame, takes over is no edge.
        const goesOn = (line: number) =>
          nodes.some(
            (other, there) =>
              there !== at &&
              there !== index &&
              !other.hidden &&
              other.style.ground === ground.style.ground &&
              !other.style.backgroundImage &&
              other.box[0] <= left &&
              other.box[0] + other.box[2] >= left + width &&
              (Math.abs(other.box[1] - line) <= 1 ||
                Math.abs(other.box[1] + other.box[3] - line) <= 1),
          );
        const edges = [gTop, gTop + gHeight].filter((line) => !goesOn(line));
        const gap = Math.min(
          ...[top, top + height].flatMap((edge) => edges.map((other) => Math.abs(edge - other))),
        );
        if (gap > maxGap) continue;
        found.push(
          ruleFinding(input, {
            rule: UI_FRAME_ON_EDGE.id,
            severity: 'review',
            node: index,
            message: { key: `checkRule.${UI_FRAME_ON_EDGE.key}`, params: {} },
            hint: { key: `checkHint.${UI_FRAME_ON_EDGE.key}`, params: { gap: Math.round(gap) } },
            kit: 'keep',
          }),
        );
        return;
      }
    });
    return found;
  },
};

/**
 * A line: a border of 1 px or less on one or two sides, painted over the node's own ground, or a
 * rule 1 px high with a background, painted over what is behind it. Its colour, its ground and the
 * heights of its horizontal edges (the top and bottom borders, or the rule itself); null for no line.
 */
function lineOf(
  nodes: readonly FactNode[],
  node: FactNode,
): { colour: string; ground: string; edges: number[] } | null {
  const [, top, width, height] = node.box;
  const widest = Math.max(...node.style.border);
  const sides = node.style.border.filter((side) => side > 0).length;
  if (widest > 0 && widest <= 1 && sides <= 2) {
    const [above, , below] = node.style.border;
    return {
      colour: node.style.borderColor,
      ground: node.style.ground,
      edges: [...(above > 0 ? [top] : []), ...(below > 0 ? [top + height] : [])],
    };
  }
  if (height <= 1 && width > 1 && !node.style.background.endsWith('00')) {
    return {
      colour: node.style.background,
      ground: nodes[node.parent]?.style.ground ?? '#ffffffff',
      edges: [top, top + height],
    };
  }
  return null;
}

const hoverPastLines: VisitRule = {
  id: UI_HOVER_PAST_LINES.id,
  run(input) {
    const { maxGap, slack } = UI_HOVER_PAST_LINES.thresholds;
    const { nodes } = input.facts;
    const found: RawFinding[] = [];
    // Rows of one list (one source element) are one fault: the first of them.
    const seen = new Set<string | number>();
    for (const read of input.facts.states) {
      const { fill } = read;
      const control = nodes[read.node];
      const parent = nodes[nodes[fill?.node ?? -1]?.parent ?? -1]?.box;
      if (fill === null || control === undefined || parent === undefined) continue;
      const [left, top, width, height] = fill.box;
      const right = left + width;
      // How far the fill ends past its parent on each side; a side that does not is no fault.
      const pastLeft = parent[0] - left > slack;
      const pastRight = right - (parent[0] + parent[2]) > slack;
      let over = 0;
      nodes.forEach((other, at) => {
        // What is inside the fill, its own lines too, is under the pointer with it.
        if (other.hidden || at === fill.node || ancestorsOf(input.facts, at).includes(fill.node)) {
          return;
        }
        const [lineLeft, , lineWidth] = other.box;
        const lineRight = lineLeft + lineWidth;
        if (lineLeft >= right || lineRight <= left) return;
        const beside = lineOf(nodes, other)?.edges.some(
          (edge) => Math.abs(edge - top) <= maxGap || Math.abs(edge - (top + height)) <= maxGap,
        );
        if (!beside) return;
        if (pastLeft && lineLeft - left > slack) over = Math.max(over, lineLeft - left);
        if (pastRight && right - lineRight > slack) over = Math.max(over, right - lineRight);
      });
      const key = control.ks ?? read.node;
      if (over === 0 || seen.has(key)) continue;
      seen.add(key);
      found.push(
        ruleFinding(input, {
          rule: UI_HOVER_PAST_LINES.id,
          severity: 'review',
          node: read.node,
          message: { key: `checkRule.${UI_HOVER_PAST_LINES.key}`, params: { name: read.name } },
          hint: { key: `checkHint.${UI_HOVER_PAST_LINES.key}`, params: { over: Math.round(over) } },
          kit: 'keep',
        }),
      );
    }
    return found;
  },
};

const faintDivider: VisitRule = {
  id: UI_FAINT_DIVIDER.id,
  run(input) {
    const { nodes } = input.facts;
    const found: RawFinding[] = [];
    // One finding for each pair of line colour and ground: the first node that has it.
    const seen = new Set<string>();
    nodes.forEach((node, index) => {
      if (node.hidden) return;
      const line = lineOf(nodes, node);
      if (line === null) return;
      const { colour, ground } = line;
      const ratio = contrast(colour, ground);
      if (ratio >= UI_FAINT_DIVIDER.thresholds.minContrast) return;
      const pair = `${colour}|${ground}`;
      if (seen.has(pair)) return;
      seen.add(pair);
      found.push(
        ruleFinding(input, {
          rule: UI_FAINT_DIVIDER.id,
          severity: 'review',
          node: index,
          message: { key: `checkRule.${UI_FAINT_DIVIDER.key}`, params: {} },
          hint: { key: `checkHint.${UI_FAINT_DIVIDER.key}`, params: { ratio: ratio.toFixed(2) } },
        }),
      );
    });
    return found;
  },
};

export const UI_EDGES_RULES: VisitRule[] = [
  sectionEdges,
  stickyGap,
  browserScrollbar,
  frameOnEdge,
  hoverPastLines,
  faintDivider,
];
