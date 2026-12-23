// What each agent of a message did, for the page's view of the work: its steps, what it said, its
// notes, its changes and its tokens. Kept in memory only, for the newest messages.

import type { ChangeAnswer } from '../../api/requests/change-schemas.ts';
import type { AiStep } from '../../api/requests/request-schemas.ts';
import type { Activity, AgentWork, Heard, LogEntry } from '../../api/requests/team-schemas.ts';

const MAX_MESSAGES = 20;
const MAX_LOG = 200;

export type ActivityStore = ReturnType<typeof createActivity>;

export function createActivity(now: () => Date) {
  /** The agents of each message, by their part; the oldest message first. */
  const messages = new Map<string, Map<number, AgentWork>>();
  const at = (): string => now().toISOString();
  const agentOf = (id: string, part: number): AgentWork | undefined => messages.get(id)?.get(part);
  const add = (agent: AgentWork, entry: LogEntry): void => {
    agent.log.push(entry);
    agent.log.splice(0, agent.log.length - MAX_LOG);
  };

  return {
    /** An agent begins with its first step, and works again with a later one. */
    step(id: string, part: number, step: AiStep): void {
      const agents = messages.get(id) ?? new Map<number, AgentWork>();
      messages.set(id, agents);
      for (const oldest of [...messages.keys()].slice(0, -MAX_MESSAGES)) messages.delete(oldest);
      const agent = agents.get(part) ?? { part, since: at(), until: null, tokens: 0, log: [] };
      agents.set(part, agent);
      const last = agent.log.at(-1);
      // Not twice in a row, as the message keeps it. One that had ended begins again: its time does.
      if (agent.until !== null || last?.kind !== 'step' || last.step !== step) {
        add(agent, { kind: 'step', at: at(), step });
      }
      agent.until = null;
    },

    changed(id: string, part: number, { applied, reason, findings }: ChangeAnswer): void {
      const agent = agentOf(id, part);
      if (!agent) return;
      add(
        agent,
        applied
          ? { kind: 'changed', at: at(), findings: findings.length }
          : { kind: 'refused', at: at(), reason: reason ?? '' },
      );
    },

    /** The agent of a part ended. */
    ended(id: string, part: number): void {
      const agent = agentOf(id, part);
      if (agent) agent.until ??= at();
    },

    /** The message ended, and every agent of it. */
    over(id: string): void {
      for (const agent of messages.get(id)?.values() ?? []) agent.until ??= at();
    },

    /** What agents said and used; `said` goes on from what was said just before. */
    heard(id: string, items: readonly Heard[]): void {
      for (const { part, said, note, tokens } of items) {
        const agent = agentOf(id, part);
        if (!agent) continue;
        if (tokens !== undefined) agent.tokens = tokens;
        if (said !== undefined) {
          const last = agent.log.at(-1);
          // A new entry starts with the words, not with the break before a new response.
          if (last?.kind === 'said') last.text += said;
          else if (said.trim() !== '') {
            add(agent, { kind: 'said', at: at(), text: said.trimStart() });
          }
        }
        if (note !== undefined) add(agent, { kind: 'note', at: at(), text: note });
      }
    },

    of: (id: string): Activity => ({
      now: at(),
      agents: [...(messages.get(id)?.values() ?? [])].toSorted((a, b) => a.part - b.part),
    }),
  };
}
