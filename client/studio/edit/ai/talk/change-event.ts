// The studio's `change` event, read with care like every event of the stream
// (`client/studio/live/job-events.ts`): its ops and ids go into the page's own history.

import { isRecord } from '../../../../../src/shared/values/guards.ts';
import type { LiveCodeFinding } from '../../../../../src/studio/api/edit/live-schemas.ts';
import type { ChangeEvent } from '../../../../../src/studio/api/requests/change-schemas.ts';
import { dataOf, isVersion } from '../../../live/job-events.ts';
import type { StreamEvent } from '../../../live/sse.ts';
import { readList, readOps, readStrings } from '../../history/keep-shape.ts';

const readText = (value: unknown): string | null => (typeof value === 'string' ? value : null);

function readFinding(value: unknown): LiveCodeFinding | null {
  if (!isRecord(value)) return null;
  const { rule, severity, file, line, element, message } = value;
  if (typeof rule !== 'string' || typeof file !== 'string' || typeof message !== 'string') {
    return null;
  }
  if (severity !== 'fix' && severity !== 'review') return null;
  if (typeof line !== 'number' || (element !== null && typeof element !== 'string')) return null;
  return { rule, severity, file, line, element, message };
}

function readOutcome(value: unknown): ChangeEvent['outcome'] | null {
  if (!isRecord(value) || value.outcome !== 'applied' || !isVersion(value.version)) return null;
  const etags = readStrings(value.etags);
  const renames = readStrings(value.renames);
  const inverse = readOps(value.inverse);
  const created = readList(value.created, readText);
  const live = readList(value.live, readFinding);
  if (!etags || !renames || !inverse || !created || !live) return null;
  const { version, started, merged } = value;
  if (typeof started !== 'boolean' || typeof merged !== 'boolean') return null;
  // `dropped` and `things` are for ops a tool's change never has.
  return {
    outcome: 'applied',
    version,
    started,
    etags,
    merged,
    inverse,
    renames,
    created,
    dropped: [],
    live,
  };
}

/** A `change` event; `undefined` for another event or bad data. */
export function changeOf(event: StreamEvent): ChangeEvent | undefined {
  const data = dataOf(event, 'change');
  if (!data) return undefined;
  const { slug, request, tab, undo, first } = data;
  if (typeof slug !== 'string' || typeof request !== 'string') return undefined;
  if (tab !== null && typeof tab !== 'string') return undefined;
  if (typeof undo !== 'boolean' || typeof first !== 'boolean') return undefined;
  const ops = readOps(data.ops);
  const outcome = readOutcome(data.outcome);
  if (!ops || !outcome) return undefined;
  return { slug, request, tab, undo, first, ops, outcome };
}
