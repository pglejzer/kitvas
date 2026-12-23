// The agents of a message, one row each: its colour, its name, what it does now, its time and
// tokens, and a track of when it worked. The open row has the agent's log under it: its words, steps,
// changes and notes, the oldest first. An agent alone has no row, only its log: the row would repeat
// the head line. The words are the agents' own: they go in with `textContent` only.

import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';
import type { Activity, LogEntry } from '../../../../../src/studio/api/requests/team-schemas.ts';
import { TEAM_TONES } from '../../../../../src/studio/pages/brand/team.ts';
import { icon } from '../../../ui/icon.ts';
import { el } from '../../props/controls/controls.ts';
import { text } from '../../texts.ts';
import { toolOf } from '../talk/talk.ts';
import { type Drawn, keptList, setText, setVar } from './dom.ts';
import { clock, count, logLineOf, type Member, membersOf, type Span } from './facts.ts';

type Row = Member & { name: string; open: boolean; alone: boolean };

/** A part by its title; part 0 is the lead of a team, or the tool that works alone. */
const nameOf = (request: RequestView, part: number): string =>
  request.parts[part - 1]?.title ?? (request.team ? text('ai.team.lead') : toolOf(request));

const toneOf = (part: number): string => TEAM_TONES[part - 1]?.tone ?? 'var(--st-color-ink-mid)';

function stretchItem(): Drawn<Span> {
  const element = el('span');
  return {
    element,
    write({ from, width }) {
      setVar(element, '--from', `${from}%`);
      setVar(element, '--width', `${width}%`);
    },
  };
}

function logItem(first: LogEntry): Drawn<LogEntry> {
  const element = el('li');
  element.dataset.kind = first.kind;
  const head = el('span', 'claude-work-key');
  const words = el('p', 'claude-words');
  element.append(head, words);
  return {
    element,
    write(entry) {
      const line = logLineOf(entry);
      setText(head, line.key === null ? '' : text(line.key, line.params));
      setText(words, line.words ?? '');
    },
  };
}

function rowOf(
  id: string,
  { part }: Row,
  press: (part: number, elements: readonly string[]) => void,
): Drawn<Row> {
  const element = el('li');
  const button = el('button', 'claude-work-row');
  button.type = 'button';
  button.dataset.aiFocus = `work:${id}:${part}`;
  button.setAttribute('aria-controls', `work-${id}-${part}`);
  const dot = el('span', 'k-dot');
  dot.setAttribute('aria-hidden', 'true');
  const title = el('span', 'claude-work-name');
  const name = el('span', 'k-clip');
  title.append(name, icon('chevron-down'));
  const time = el('span', 'claude-work-time');
  const second = el('span', 'claude-work-second');
  const line = el('span', 'k-clip');
  const share = el('span', 'claude-work-time');
  second.append(line, share);
  const track = el('span', 'claude-work-track');
  button.append(dot, title, time, second, track);
  const log = el('ol', 'claude-work-log');
  log.id = `work-${id}-${part}`;
  element.append(button, log);
  const writeStretches = keptList(track, stretchItem);
  const writeLog = keptList(log, logItem);
  let elements: readonly string[] = [];
  button.addEventListener('click', () => press(part, elements));
  return {
    element,
    write(row) {
      elements = row.elements;
      setVar(element, '--tone', toneOf(part));
      button.hidden = row.alone;
      button.setAttribute('aria-expanded', String(row.open));
      setText(name, row.name);
      setText(time, row.time === null ? '' : clock(row.time));
      setText(line, 'said' in row.line ? row.line.said : text(row.line.key));
      // The agent's own words take the whole line. 0 tokens: not counted yet.
      share.hidden = 'said' in row.line || row.tokens === 0;
      setText(share, text('ai.work.share', { n: count(row.tokens), percent: row.share }));
      writeStretches(row.spans);
      log.hidden = !(row.alone || row.open);
      // A closed log is not kept up to date: it is written when it opens.
      if (!log.hidden) writeLog(row.log);
    },
  };
}

/** `press` hears a row's button: the part and what of the page is its own. */
export function createAgents(
  id: string,
  press: (part: number, elements: readonly string[]) => void,
): {
  element: HTMLElement;
  write(request: RequestView, activity: Activity, openPart: number | null): void;
} {
  const element = el('ul', 'claude-work-agents');
  element.setAttribute('aria-label', text('ai.work.members'));
  const rows = keptList<Row>(element, (first) => rowOf(id, first, press));
  return {
    element,
    write(request, activity, openPart) {
      rows(
        membersOf(request, activity).map((member) => ({
          ...member,
          name: nameOf(request, member.part),
          open: member.part === openPart,
          alone: !request.team,
        })),
      );
    },
  };
}
