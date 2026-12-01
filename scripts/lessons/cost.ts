// The token use of the agents of one session whose first message holds a given text.
// Prints totals only, never the text of a transcript.
//   node scripts/lessons/cost.ts <session id> <text the trial's briefs hold>
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

type Totals = { turns: number; output: number; cacheRead: number; cacheWrite: number };

const [session, text] = process.argv.slice(2);
if (session === undefined || text === undefined) {
  throw new Error('Give the session id and the text the briefs hold.');
}
const dir = join(
  homedir(),
  '.claude',
  'projects',
  'C--Users-glejz-Desktop-projekty-kitvas',
  session,
  'subagents',
);

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value)) : {};
const count = (value: unknown): number => (typeof value === 'number' ? value : 0);

function firstText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((part) => String(record(part).text ?? '')).join(' ');
}

const total: Totals = { turns: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
let agents = 0;
for (const name of readdirSync(dir).filter((file) => file.endsWith('.jsonl'))) {
  let first: string | null = null;
  const sum: Totals = { turns: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const seen = new Set<unknown>();
  for (const line of readFileSync(join(dir, name), 'utf8').split('\n')) {
    if (line === '') continue;
    let entry: Record<string, unknown>;
    try {
      entry = record(JSON.parse(line));
    } catch {
      break;
    }
    const message = record(entry.message);
    if (first === null && entry.type === 'user') first = firstText(message.content);
    const usage = record(message.usage);
    if (entry.type === 'assistant' && message.usage !== undefined && !seen.has(message.id)) {
      seen.add(message.id);
      sum.output += count(usage.output_tokens);
      sum.cacheRead += count(usage.cache_read_input_tokens);
      sum.cacheWrite += count(usage.cache_creation_input_tokens);
      sum.turns += 1;
    }
  }
  if (first === null || !first.includes(text)) continue;
  agents += 1;
  total.turns += sum.turns;
  total.output += sum.output;
  total.cacheRead += sum.cacheRead;
  total.cacheWrite += sum.cacheWrite;
}
const sumAll = total.output + total.cacheRead + total.cacheWrite;
console.log(
  `agents ${agents}  turns ${total.turns}  out ${total.output}  cacheRead ${total.cacheRead}  cacheWrite ${total.cacheWrite}  sum ${sumAll}`,
);
