// The editor's routes (plan 13, C3): its state, one element as written, the edits, "Save version",
// "Undo save" (plan 15) and the off-kit values. The rules are in the edit and drafts modules; a handler checks the input
// and calls them. An edit answers 200 with an `outcome` for every well-formed request.

import { type DraftStore, endEditSession, reopenEditSession } from '../../../drafts/index.ts';
import {
  type EditCompiler,
  type EditOp,
  editState,
  fileOfId,
  type ImageFiles,
  idsOf,
  inspectElement,
  offKitValues,
  textSourceOf,
} from '../../../edit/index.ts';
import type { KitStore } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { etagOf } from '../../http/etag.ts';
import { issueEntries, RequestError } from '../../http/problem.ts';
import { type ApiRoute, apiRoute } from '../../http/router.ts';
import { EmptyBody, SlugParams } from '../schemas.ts';
import {
  EditEndSchema,
  EditOutcomeSchema,
  EditRequestSchema,
  EditStateSchema,
  InspectQuerySchema,
  InspectSchema,
  OffKitSchema,
  SOURCE_PATH,
  TextSourceQuerySchema,
  TextSourceSchema,
} from './edit-schemas.ts';
import { editorOf, inTurn, liveOf, writeEdits } from './edit-write.ts';
import { SessionReopenRequestSchema, SessionReopenSchema } from './session-schemas.ts';

/** A version's source files and their ETags, by path. */
type Etags = Record<string, string>;

/** What the editor needs that only `src/main.ts` and the live loop can give. */
export type EditDeps = {
  /** esbuild's `jsxDev` compile: finds an element in the current text and checks a result. */
  compiler: EditCompiler;
  /**
   * Right before an edit's files are written, with their new ETags and the tab that asked, when
   * the request named one: the watcher's `expect`.
   */
  beforeWrite?: (slug: string, version: number, etags: Etags, tab?: string) => void;
  /** Right after an edit's files are written, with the same ETags. */
  afterWrite?: (slug: string, version: number, etags: Etags) => void;
  /** Why the live loop's last build of a draft was refused, until one succeeds: its `refused`. */
  refused?: (slug: string) => string | undefined;
  /** Stops the compiler; the studio calls it when it closes. */
  dispose?: () => Promise<void>;
  /** Lists a version's image files for the background image picker; none without it. */
  images?: ImageFiles | undefined;
};

export type EditRouteDeps = {
  drafts: DraftStore;
  kits: KitStore;
  now(): Date;
  t: Translate;
  /** Without it the routes that read the TSX (inspect, edits) answer 500. */
  edit?: EditDeps | undefined;
};

/**
 * An element id names a source file of the version (`sections/Hero:…` is
 * `src/tsx/sections/Hero.tsx`); one whose path would leave `src/tsx/` is refused.
 */
const namesSourceFile = (id: string): boolean => SOURCE_PATH.test(fileOfId(id));

/** `path=0,2` as places, `path=` as none; anything else is no path (the schema refuses it). */
const pathOf = (raw: string | null): number[] | null =>
  raw === null || !/^(?:\d{1,5}(?:,\d{1,5})*)?$/.test(raw)
    ? null
    : raw.split(',').flatMap((part) => (part === '' ? [] : [Number(part)]));

export function editRoutes(deps: EditRouteDeps): ApiRoute[] {
  /** Every op names an element of a source file; the pointer says which one does not. */
  const checkOps = (ops: EditOp[]): void => {
    const errors = ops.flatMap((op, index) =>
      idsOf(op).every(namesSourceFile)
        ? []
        : [
            {
              pointer: `/ops/${index}${'id' in op ? '/id' : ''}`,
              detail: deps.t('studio.edit.badElement'),
            },
          ],
    );
    if (errors.length > 0) throw new RequestError('BODY_INVALID', {}, { errors });
  };

  return [
    apiRoute({
      id: 'getEditState',
      summary: 'What the editor needs first: the latest version, the session, ETags and tokens.',
      method: 'GET',
      path: '/api/v1/drafts/{slug}/edits',
      policy: 'read',
      params: SlugParams,
      request: null,
      response: { status: 200, schema: EditStateSchema },
      handle: ({ params }) => {
        const reads = { drafts: deps.drafts, kits: deps.kits, etag: etagOf };
        const state = editState(reads, params.slug);
        const reason = deps.edit?.refused?.(params.slug);
        return { status: 200, body: reason === undefined ? state : { ...state, reason } };
      },
    }),
    apiRoute({
      id: 'inspectElement',
      summary:
        'One element of the latest version as its source writes it. Query: `id`, `path` for the copy its list is read for, and `scope=item` (with `path`) for the own class of that copy (ADR 0072).',
      method: 'GET',
      path: '/api/v1/drafts/{slug}/inspect',
      policy: 'read',
      params: SlugParams,
      request: null,
      response: { status: 200, schema: InspectSchema },
      handle: async ({ params, query }) => {
        // `path` left out reads the list for no one copy; a `path` that is not numbers is refused,
        // and so is a `scope` other than `item` or one without a `path`.
        const rawPath = query.get('path');
        const rawScope = query.get('scope');
        // The row the page told: all three or none (a missing one fails the schema).
        const row = ['rowKey', 'rowRead', 'rowCaller'].some((name) => query.has(name))
          ? {
              key: query.get('rowKey'),
              read: query.get('rowRead')?.split('.'),
              caller: query.get('rowCaller'),
            }
          : undefined;
        const parsed = InspectQuerySchema.safeParse({
          id: query.get('id'),
          ...(rawPath === null ? {} : { path: pathOf(rawPath) }),
          ...(rawScope === null ? {} : { scope: rawScope }),
          ...(row === undefined ? {} : { row }),
        });
        if (!parsed.success || !namesSourceFile(parsed.data.id)) {
          throw new RequestError(
            'REQUEST_INVALID',
            { detail: deps.t('studio.edit.badId') },
            parsed.success ? {} : { errors: issueEntries(parsed.error.issues) },
          );
        }
        const inspected = await inspectElement(
          {
            drafts: deps.drafts,
            kits: deps.kits,
            compiler: editorOf(deps).compiler,
            etag: etagOf,
            images: editorOf(deps).images,
          },
          params.slug,
          parsed.data.id,
          parsed.data.path,
          parsed.data.scope,
          parsed.data.row,
        );
        return { status: 200, body: inspected };
      },
    }),
    apiRoute({
      id: 'checkTextSource',
      summary:
        'Whether the text a copy of an element shows has one string literal of its file behind it (ADR 0060). Query: `id`, `text`, `path`.',
      method: 'GET',
      path: '/api/v1/drafts/{slug}/text-source',
      policy: 'read',
      params: SlugParams,
      request: null,
      response: { status: 200, schema: TextSourceSchema },
      handle: async ({ params, query }) => {
        const parsed = TextSourceQuerySchema.safeParse({
          id: query.get('id'),
          text: query.get('text'),
          path: pathOf(query.get('path')),
        });
        if (!parsed.success || !namesSourceFile(parsed.data.id)) {
          throw new RequestError(
            'REQUEST_INVALID',
            { detail: deps.t('studio.edit.badId') },
            parsed.success ? {} : { errors: issueEntries(parsed.error.issues) },
          );
        }
        const { id, text, path } = parsed.data;
        const reason = await textSourceOf(
          { drafts: deps.drafts, compiler: editorOf(deps).compiler },
          params.slug,
          id,
          text,
          path,
        );
        return { status: 200, body: { reason } };
      },
    }),
    apiRoute({
      id: 'applyEdits',
      summary:
        'Writes a gesture of edits; the first one starts a version. Always 200 with an outcome.',
      method: 'POST',
      path: '/api/v1/drafts/{slug}/edits',
      policy: 'write',
      params: SlugParams,
      request: EditRequestSchema,
      response: { status: 200, schema: EditOutcomeSchema },
      handle: async ({ params, body }) => {
        checkOps(body.ops);
        const { slug } = params;
        const { tab, ...input } = body;
        const outcome = await inTurn(deps.drafts, slug, () =>
          writeEdits(deps, { slug, ...input }, tab),
        );
        if (outcome.outcome !== 'applied') return { status: 200, body: outcome };
        const live = await liveOf(deps, slug, body.ops, outcome);
        return { status: 200, body: { ...outcome, live } };
      },
    }),
    apiRoute({
      id: 'endEditSession',
      summary: '"Save version": ends the editing session; the next edit starts a new version.',
      method: 'POST',
      path: '/api/v1/drafts/{slug}/edits/end',
      policy: 'write',
      params: SlugParams,
      request: EmptyBody,
      response: { status: 200, schema: EditEndSchema },
      handle: ({ params }) => ({ status: 200, body: endEditSession(deps.drafts, params.slug) }),
    }),
    apiRoute({
      id: 'reopenEditSession',
      summary: '"Undo save": opens the ended session again while its version is still the latest.',
      method: 'POST',
      path: '/api/v1/drafts/{slug}/edits/reopen',
      policy: 'write',
      params: SlugParams,
      request: SessionReopenRequestSchema,
      response: { status: 200, schema: SessionReopenSchema },
      handle: ({ params, body }) => {
        const result = reopenEditSession(deps.drafts, params.slug, body);
        if (!result.reopened) {
          throw new KitvasError('EDIT_SESSION_TAKEN', {
            slug: params.slug,
            version: body.version,
            latest: result.version,
          });
        }
        return { status: 200, body: { version: result.version, reopened: true } };
      },
    }),
    apiRoute({
      id: 'listOffKit',
      summary: 'Raw values outside the kit in the latest version, with the nearest kit token.',
      method: 'GET',
      path: '/api/v1/drafts/{slug}/off-kit',
      policy: 'read',
      params: SlugParams,
      request: null,
      response: { status: 200, schema: OffKitSchema },
      handle: ({ params }) => ({
        status: 200,
        body: offKitValues({ drafts: deps.drafts, kits: deps.kits }, params.slug),
      }),
    }),
  ];
}
