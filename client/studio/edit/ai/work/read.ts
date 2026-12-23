// The studio's activity answer read with care, as the page reads every answer (`../requests.ts`): an
// answer of another shape is none. No DOM.

import { isRecord as isObject } from '../../../../../src/shared/values/guards.ts';
import { AI_STEPS } from '../../../../../src/studio/api/requests/request-limits.ts';
import type {
  Activity,
  AgentWork,
  LogEntry,
} from '../../../../../src/studio/api/requests/team-schemas.ts';

const isText = (value: unknown): value is string => typeof value === 'string';
const isCount = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0;
const isTime = (value: unknown): value is string =>
  isText(value) && !Number.isNaN(Date.parse(value));

function readEntry(value: unknown): LogEntry | undefined {
  if (!isObject(value)) return undefined;
  const { kind, at, text, findings, reason } = value;
  if (!isTime(at)) return undefined;
  if (kind === 'step') {
    const step = AI_STEPS.find((one) => one === value.step);
    return step && { kind, at, step };
  }
  if (kind === 'said' || kind === 'note') return isText(text) ? { kind, at, text } : undefined;
  if (kind === 'changed') return isCount(findings) ? { kind, at, findings } : undefined;
  if (kind === 'refused') return isText(reason) ? { kind, at, reason } : undefined;
  return undefined;
}

function readAgent(value: unknown): AgentWork | undefined {
  if (!isObject(value)) return undefined;
  const { part, since, until, tokens } = value;
  if (!isCount(part) || !isCount(tokens) || !isTime(since)) return undefined;
  if (!(until === null || isTime(until)) || !Array.isArray(value.log)) return undefined;
  const log = value.log.map(readEntry);
  if (!log.every((one): one is LogEntry => one !== undefined)) return undefined;
  return { part, since, until, tokens, log };
}

export function readActivity(body: unknown): Activity | null {
  if (!isObject(body) || !isTime(body.now) || !Array.isArray(body.agents)) return null;
  const agents = body.agents.map(readAgent);
  if (!agents.every((one): one is AgentWork => one !== undefined)) return null;
  return { now: body.now, agents };
}
