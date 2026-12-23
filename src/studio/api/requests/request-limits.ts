// The lists, limits and times of a request to Claude from the editor (spec 4d, goals 1, 2 and 9).
// It imports nothing, so the editor's page reads it as it is (`client/studio/edit/ai/requests.ts`,
// ADR 0080); `request-schemas.ts` builds its schemas from it and re-exports every name.

export const REQUEST_KINDS = ['say', 'improve', 'ask', 'note', 'why'] as const;
export const REQUEST_STATUSES = ['waiting', 'taken', 'answered', 'failed', 'dropped'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
/** Whether a Claude Code session takes the requests now (`ListeningSchema`). */
export const LISTENING_STATES = ['listening', 'working', 'off'] as const;

/** Spec 4d, goal 9: the limits of a request and of an answer. */
export const MAX_REQUEST_TEXT = 1_000;
export const MAX_REQUEST_ELEMENTS = 20;
export const MAX_OPEN_REQUESTS = 200;
export const MAX_VARIANTS = 3;
export const MAX_VARIANT_CHANGES = 40;
export const MAX_VARIANT_LABEL = 60;
export const MAX_ANSWER_BYTES = 64 * 1024;
export const MAX_REQUEST_WORDS = 500;
/** What a message of the talk may ask to be done with. */
export const AI_MODELS = ['haiku', 'sonnet', 'opus', 'fable'] as const;
export const AI_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export const DEFAULT_AI = { model: 'sonnet', effort: 'medium' } as const;
/** What the tool does now; each has its words in the studio (`ai.step.<step>`). */
export const AI_STEPS = ['reading', 'kit', 'changing', 'checking'] as const;
export const MAX_STEPS = 50;
/** A team: the agents that share a message out, beside the one that leads (part 0). */
export const MAX_PARTS = 4;
export const PART_STATES = ['waiting', 'working', 'done', 'failed', 'stopped'] as const;
export const MAX_PART_TITLE = 32;
export const MAX_PART_TASK = 600;
export const MAX_NOTE = 300;
export const MAX_REQUEST_IMAGES = 4;
/** A request `kitvas inbox` took waits again after this long with no answer: its session ended. */
export const TAKEN_TIMEOUT_MS = 15 * 60 * 1_000;
/** A message taken through `next` fails once its tool has not waited or called for this long. */
export const TOOL_GONE_MS = 20_000;
/** Claude counts as listening while a take waits, or for this long after one ended. */
export const LISTEN_GRACE_MS = 15_000;
