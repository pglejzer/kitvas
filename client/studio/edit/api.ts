// The editor's calls to the studio API (plan 13, C3), with the page cookie. The shapes are the
// server's schemas (`src/studio/api/edit/edit-schemas.ts`); a network error answers as status 0.

import type { RowEvidence } from '../../../src/shared/values/reads.ts';
import type {
  EditEnd,
  EditOutcome,
  EditRequest,
  EditState,
  Inspect,
  OffKit,
  TextSource,
} from '../../../src/studio/api/edit/edit-schemas.ts';
import type { SessionReopen } from '../../../src/studio/api/edit/session-schemas.ts';
import type {
  Palette,
  Structure,
  Subtree,
} from '../../../src/studio/api/edit/structure-schemas.ts';
import type { LinkSet, SetLinkRequest } from '../../../src/studio/api/flows/flow-schemas.ts';
import type {
  ImageDelete,
  ImageList,
  ImageUpload,
  ImageUploadRequest,
} from '../../../src/studio/api/images/image-schemas.ts';
import type { Waiver } from '../../../src/studio/api/waivers/waiver-schemas.ts';
import { type Answer, call, draftPath } from '../api/request.ts';
import { TAB } from './sync/tab.ts';

export type { Answer };

const base = draftPath;

export const getEditState = (slug: string): Promise<Answer<EditState>> =>
  call('GET', `${base(slug)}/edits`);

/** Sets where an element of the draft leads in the player; `to` null removes its link. */
export const postLink = (slug: string, body: SetLinkRequest): Promise<Answer<LinkSet>> =>
  call('POST', `${base(slug)}/links`, body);

/**
 * One element as its source writes it. `path` (ADR 0065): the rendered copy its `list` is read
 * for, its place in each list around it; left out, the list is read for no one copy. `scope`
 * `item` (ADR 0072, needs `path`): the answer is read for that copy's own class.
 */
export const inspect = (
  slug: string,
  id: string,
  path?: readonly number[],
  scope?: 'item',
  row?: RowEvidence,
): Promise<Answer<Inspect>> => {
  const copy = path === undefined ? '' : `&path=${path.join(',')}`;
  const own = scope === undefined || path === undefined ? '' : `&scope=${scope}`;
  // The row the page told, for a part of a row component a list of another file draws.
  const told =
    row === undefined || own === ''
      ? ''
      : `&${new URLSearchParams({ rowKey: row.key, rowRead: row.read.join('.'), rowCaller: row.caller })}`;
  return call('GET', `${base(slug)}/inspect?id=${encodeURIComponent(id)}${copy}${own}${told}`);
};

/**
 * ADR 0060: whether the text copy `path` of the element shows has one string literal of its file
 * behind it (`reason: null`), so a double click may open the inline editor. Reads only.
 */
export const getTextSource = (
  slug: string,
  asked: { id: string; text: string; path: readonly number[] },
): Promise<Answer<TextSource>> => {
  const query = `id=${encodeURIComponent(asked.id)}&text=${encodeURIComponent(asked.text)}`;
  return call('GET', `${base(slug)}/text-source?${query}&path=${asked.path.join(',')}`);
};

/** Every edit request names this page's tab: the `source` event of its write says so again. */
export const postEdits = (slug: string, request: EditRequest): Promise<Answer<EditOutcome>> =>
  call('POST', `${base(slug)}/edits`, { ...request, tab: TAB });

export const endSession = (slug: string): Promise<Answer<EditEnd>> =>
  call('POST', `${base(slug)}/edits/end`, {});

/** "Undo save": opens the ended session again; a refusal answers 409 `EDIT_SESSION_TAKEN`. */
export const reopenSession = (
  slug: string,
  session: { version: number; startedAt: string },
): Promise<Answer<SessionReopen>> => call('POST', `${base(slug)}/edits/reopen`, session);

export const getOffKit = (slug: string): Promise<Answer<OffKit>> =>
  call('GET', `${base(slug)}/off-kit`);

// Structure (spec 4b; plan 14, C10).
export const getStructure = (slug: string): Promise<Answer<Structure>> =>
  call('GET', `${base(slug)}/structure`);

export const getPalette = (slug: string): Promise<Answer<Palette>> =>
  call('GET', `${base(slug)}/palette`);

export const getSubtree = (slug: string, id: string): Promise<Answer<Subtree>> =>
  call('GET', `${base(slug)}/subtree?id=${encodeURIComponent(id)}`);

// Images and waivers (spec 4c, goals 6 and 10; plan 16, task E).
/** Stores an image in the latest version's `src/img/`; the answer names the stored file. */
export const postImage = (
  slug: string,
  request: ImageUploadRequest,
): Promise<Answer<ImageUpload>> => call('POST', `${base(slug)}/images`, request);

/** The image files of the latest version's `src/img/`, sorted by name. */
export const getImages = (slug: string): Promise<Answer<ImageList>> =>
  call('GET', `${base(slug)}/images`);

/** Removes an image of the latest version for good; `deleted: false` says the draft still uses it. */
export const deleteImage = (slug: string, file: string): Promise<Answer<ImageDelete>> =>
  call('DELETE', `${base(slug)}/images/${encodeURIComponent(file)}`, {});

type WaiverList = { waivers: Waiver[] };

export const getWaivers = (slug: string): Promise<Answer<WaiverList>> =>
  call('GET', `${base(slug)}/waivers`);

/** Accepts a finding of this rule on this element (`null`: a finding with no element). */
export const postWaiver = (
  slug: string,
  request: { rule: string; element: string | null; reason: string },
): Promise<Answer<WaiverList>> => call('POST', `${base(slug)}/waivers`, request);

export const postWithdraw = (
  slug: string,
  request: { rule: string; element: string | null },
): Promise<Answer<WaiverList>> => call('POST', `${base(slug)}/waivers/withdraw`, request);
