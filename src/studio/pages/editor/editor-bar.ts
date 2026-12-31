// The editor screen's top bar (plan 15, C4; plan 18, task A), the shared `.k-bar` in three parts:
// the kitvas mark (a link home), "Drafts / title" and the version menu; Preview | Edit; and the
// end. On a version that can be edited the end holds Claude's status, the session line, undo and
// redo (in Edit) or the findings, the notes and Compare (in Preview), View, More, Share and Save
// version (`client/studio/edit/history/session.ts` runs the session's controls). On any other version
// it holds Claude's status, the findings, Compare, View, More and, outside compare, Share. The status
// is the slot every bar has (`barStatusSlot`, painted by `client/studio/shell/bar-status.ts`). The
// menus are plain links in `<details>`, so they work without the script; More holds Compare and the
// list of shortcuts, which `?` opens too. A word beside an icon (`k-bar-word`) gives way in a narrow bar
// (`skin/editor/shell/bar.ts`); the icon and the name stay.

import type { Draft } from '../../../drafts/index.ts';
import { OPTION_PARAM, type Translate } from '../../../shared/index.ts';
import type { DraftChoice } from '../../views/draft-query.ts';
import { type DraftStatus, statusLine } from '../../views/status.ts';
import type { ChoiceLink } from '../draft/draft-links.ts';
import { type Html, html, trusted } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { barStatusSlot, homeLink } from '../shell.ts';
import { viewButton } from '../view-settings.ts';

/** Why Edit is off for the version shown: comparing, an older version, or one not built. */
export type EditBlock = 'compare' | 'old' | 'unbuilt';

export type EditView = {
  built: boolean;
  version: number;
  latest: number;
  /** The compared version, `0` for a rework's original; `null` without compare. */
  compare: number | null;
};

/** Only the latest built version, outside compare, can be edited; `null` when this one can. */
export function editBlock(view: EditView): EditBlock | null {
  if (view.compare !== null) return 'compare';
  if (view.version !== view.latest) return 'old';
  if (!view.built) return 'unbuilt';
  return null;
}

export type BarInput = {
  t: Translate;
  draft: Draft;
  choice: DraftChoice;
  link: ChoiceLink;
  latest: number;
  /** The versions that hold quick sketches: their link leads to the sketches, not to a page. */
  sketches: readonly number[];
  block: EditBlock | null;
  /** What the checks found at the state and width shown: the bar's findings count. */
  status: DraftStatus;
};

type PickItem = { label: string; tag: string | null; href: string; current: boolean };

const CURRENT = trusted(' aria-current="true"');

/** A link of a menu; the one shown is marked, with a tick at its end. */
function pickLink(item: PickItem): Html {
  const tag = item.tag === null ? '' : html`<span class="k-meta">${item.tag}</span>`;
  const tick = item.current ? html`<span class="bar-tick">${icon('check')}</span>` : '';
  return html`<a class="k-menu-item" href="${item.href}"${item.current ? CURRENT : ''}><span>${item.label}</span>${tag}${tick}</a>`;
}

/** A menu of links; `region` names it for the script and the tests (C4). */
function pickMenu(region: string, name: string, summary: Html, items: Html[], end: boolean): Html {
  const list = end ? 'k-pop k-menu bar-list bar-list-end' : 'k-pop k-menu bar-list';
  const entries = items.map((item) => html`<li>${item}</li>`);
  return html`<details class="bar-menu" data-shell="${region}"><summary class="k-btn">${summary}${icon('chevron-down')}</summary><ul class="${list}" role="list" aria-label="${name}">${entries}</ul></details>`;
}

/** Every version, newest first, the one shown marked; the latest and one of sketches say so. */
function versionMenu(input: BarInput): Html {
  const { t, draft, choice, link } = input;
  const latest = t('studio.edit.shell.latest');
  const tagOf = (version: number): string | null => {
    if (input.sketches.includes(version)) return t('studio.edit.shell.sketches');
    return version === input.latest ? latest : null;
  };
  const items = [...draft.versions]
    .sort((a, b) => b.number - a.number)
    .map((entry) =>
      pickLink({
        label: t('studio.draft.versionCaption', { version: entry.number }),
        tag: tagOf(entry.number),
        href: link({ version: entry.number }),
        current: entry.number === choice.version,
      }),
    );
  const tag =
    choice.version === input.latest
      ? html`<span class="k-meta" data-version-latest>${latest}</span>`
      : '';
  // With the editor: hidden until the studio refuses a build of the draft, whose words the script
  // gives it (`client/studio/edit/sync/older-build.ts`).
  const older =
    input.block === null
      ? html`<span class="k-added" data-tone="fix" role="img" data-older-build hidden>${icon('alert')}</span>`
      : '';
  // The Versions list names an older version it opens here (`client/studio/edit/timeline/`).
  const summary = html`<span data-version-name>${t('studio.draft.versionCaption', { version: choice.version })}</span>${tag}${older}`;
  return pickMenu('version', t('studio.edit.shell.versions'), summary, items, false);
}

/** An icon and its word; the word gives way in a narrow bar and still names the control. */
const iconWord = (name: 'compare' | 'more', word: string): Html =>
  html`${icon(name)}<span class="k-bar-word">${word}</span>`;

function compareSummary(t: Translate, compare: number | undefined): Html {
  if (compare === undefined) return iconWord('compare', t('studio.edit.shell.compare'));
  const label =
    compare === 0
      ? t('studio.edit.shell.comparingOriginal')
      : t('studio.edit.shell.comparing', { version: compare });
  return iconWord('compare', label);
}

/** What compare can show: the other versions, newest first, then a rework's original. */
function compareItems(input: BarInput): PickItem[] {
  const { t, draft, choice, link } = input;
  const items: PickItem[] = draft.versions
    .map((entry) => entry.number)
    .filter((number) => number !== choice.version)
    .sort((a, b) => b - a)
    .map((number) => ({
      label: t('studio.draft.versionCaption', { version: number }),
      tag: null,
      href: link({}, number),
      current: choice.compare === number,
    }));
  if (draft.kind === 'rework') {
    const label = t('studio.draft.original');
    items.push({ label, tag: null, href: link({}, 0), current: choice.compare === 0 });
  }
  return items;
}

/** The compare links and, while comparing, "Stop comparing"; none when there is nothing to show. */
function compareLinks(input: BarInput): Html[] {
  const { t, choice, link } = input;
  const items = compareItems(input).map(pickLink);
  if (choice.compare === undefined) return items;
  const stop = html`<a class="k-menu-item" href="${link({}, null)}"><span>${t('studio.draft.stopCompare')}</span></a>`;
  return [...items, stop];
}

/**
 * The other versions, the original of a rework (version 0), and "Stop comparing" while comparing.
 * With nothing to compare it keeps its place in the bar, off, and says why.
 */
function compareMenu(input: BarInput): Html {
  const { t, choice } = input;
  const links = compareLinks(input);
  if (links.length === 0) {
    return html`<button type="button" class="k-btn" data-shell="compare" disabled title="${t('studio.edit.shell.compareNone')}">${iconWord('compare', t('studio.edit.shell.compare'))}</button>`;
  }
  const name = t('studio.edit.shell.compareList');
  return pickMenu('compare', name, compareSummary(t, choice.compare), links, true);
}

/** More: Compare (the same links as the bar's menu, which Edit hides) and the shortcuts. */
function moreMenu(input: BarInput): Html {
  const { t } = input;
  const links = compareLinks(input);
  const compare =
    links.length === 0
      ? html`<p class="k-meta bar-list-head">${t('studio.edit.shell.compareNone')}</p>`
      : html`<p class="k-meta bar-list-head">${t('studio.edit.shell.compareList')}</p>${links}`;
  const shortcuts = html`<button type="button" class="k-menu-item" data-shell="shortcuts">${t('studio.edit.shell.shortcuts')}<kbd class="k-kbd">?</kbd></button>`;
  // Delete moves the draft to the trash, where it can be brought back (ADR 0064).
  const { draft } = input;
  const remove = html`<button type="button" class="k-menu-item" data-trash-delete data-slug="${draft.slug}" data-title="${draft.title}">${t('studio.trash.menuDelete')}</button>`;
  const name = t('studio.edit.shell.more');
  return html`<details class="bar-menu"><summary class="k-btn" aria-label="${name}" title="${name}">${iconWord('more', name)}</summary><div class="k-pop k-menu bar-list bar-list-end" data-shell="more">${compare}<div class="k-menu-sep"></div>${shortcuts}<div class="k-menu-sep"></div>${remove}</div></details>`;
}

/** Preview and Edit; Edit is off, with the reason as its tooltip, on a version it cannot edit. */
function modeSwitch(input: BarInput): Html {
  const { t, block } = input;
  const off =
    block === null ? '' : html` disabled title="${t(`studio.edit.shell.reason.${block}`)}"`;
  return html`<div class="k-seg bar-modes" role="group" aria-label="${t('studio.edit.shell.mode')}"><button type="button" data-shell-mode="preview" aria-pressed="true">${t('studio.edit.shell.preview')}</button><button type="button" data-shell-mode="edit" aria-pressed="false"${off}>${t('studio.edit.shell.edit')}</button></div>`;
}

/** The state dot of the findings: a tone when there is one to say, green only when every check ran. */
function findingsDot(status: DraftStatus): 'fix' | 'review' | 'good' | null {
  if (status.kind !== 'checked') return null;
  if (status.fix > 0 || status.away === 'fix') return 'fix';
  if (status.review > 0 || status.away === 'review') return 'review';
  return status.partly ? null : 'good';
}

/** What the checks found, as the Checks pane shows it; a click opens that pane (C8). */
function findingsButton(input: BarInput): Html {
  const { t, status } = input;
  const line = statusLine(status);
  const tone = findingsDot(status);
  const dot =
    tone === null
      ? html`<span class="k-dot" aria-hidden="true"></span>`
      : html`<span class="k-dot" data-state="${tone}" aria-hidden="true"></span>`;
  const open = t('studio.edit.shell.open', { name: t('studio.edit.shell.tab.checks') });
  return html`<button type="button" class="k-btn" data-bar-findings data-open-pane="checks" title="${open}">${dot}<span>${t(line.key, line.params)}</span></button>`;
}

/**
 * A button that opens a pane and carries its open count, hidden until its script shows it: the notes
 * (C8, task B), and the comments for the phone, where no rail is.
 */
function countedButton(t: Translate, pane: 'notes' | 'comments'): Html {
  const name = t(`studio.edit.${pane}.title`);
  const open = t('studio.edit.shell.open', { name });
  return html`<button type="button" class="k-btn" data-bar-${pane} data-open-pane="${pane}" title="${open}" hidden>${name}<span class="k-count" data-count></span></button>`;
}

/**
 * "Play from here": the player at this screen and state. Always there and an icon alone, as an
 * editor's Present button is: a first link plays with no reload, and the bar keeps its widths. In
 * no mode group and on a phone too; `client/studio/draft/page.ts` follows the state shown and the
 * options menu the values. It plays the option values and the version the page shows.
 */
function playLink(input: BarInput): Html {
  const { t, draft, choice } = input;
  const name = t('studio.play.fromHere');
  const query = new URLSearchParams({ state: choice.state });
  if (choice.version !== input.latest) query.set('version', String(choice.version));
  for (const [id, value] of Object.entries(choice.options ?? {})) {
    query.set(`${OPTION_PARAM}${id}`, value);
  }
  return html`<a class="k-icon-btn" data-bar-play href="/play/${draft.slug}?${query.toString()}" aria-label="${name}" title="${name}">${icon('play')}</a>`;
}

function barEnd(input: BarInput): Html {
  const { t } = input;
  const status = barStatusSlot(t);
  const findings = findingsButton(input);
  const compare = compareMenu(input);
  const play = playLink(input);
  const comments = countedButton(t, 'comments');
  const tail = html`<span class="k-sep bar-sep" aria-hidden="true"></span>${viewButton(t)}${moreMenu(input)}`;
  // Its script turns it into "Sharing" with the guests' discs (`client/studio/share/button.ts`).
  // A comparison has none: guests are told nothing then, and a start would have nothing to show.
  const share =
    input.block === 'compare'
      ? ''
      : html`<button type="button" class="k-btn k-btn-line bar-share" data-share-open>${t('studio.share.open')}</button>`;
  if (input.block !== null) {
    return html`<div class="k-bar-end">${status}${findings}${comments}${compare}${play}${tail}${share}</div>`;
  }
  const undo = t('studio.edit.shell.undo');
  const redo = t('studio.edit.shell.redo');
  const edit = html`<span class="bar-group bar-in-edit"><button type="button" class="k-icon-btn" data-edit-undo disabled aria-label="${undo}" title="${undo}">${icon('undo')}</button><button type="button" class="k-icon-btn" data-edit-redo disabled aria-label="${redo}" title="${redo}">${icon('redo')}</button></span>`;
  const preview = html`<span class="bar-group bar-in-preview">${findings}${countedButton(t, 'notes')}${comments}${compare}</span>`;
  const session = html`<span class="bar-session bar-in-edit k-clip" data-edit-session role="status"></span>`;
  const save = html`<button type="button" class="k-btn" data-edit-unsave hidden>${t('studio.edit.shell.unsave')}</button><button type="button" class="k-btn k-btn-primary bar-save" data-edit-save disabled>${t('studio.edit.save')}</button>`;
  return html`<div class="k-bar-end">${status}${session}${edit}${preview}${play}${tail}${share}${save}</div>`;
}

export function editorBar(input: BarInput): Html {
  const { t, draft } = input;
  const start = html`<div class="k-bar-start">${homeLink(t, 'mark')}<a class="k-btn bar-crumb" href="/">${t('studio.nav.drafts')}</a><span class="bar-slash" aria-hidden="true">/</span><h1 class="bar-title k-clip" title="${draft.title}">${draft.title}</h1>${versionMenu(input)}</div>`;
  return html`<header class="k-bar bar-editor">${start}<div class="k-bar-mid">${modeSwitch(input)}</div>${barEnd(input)}</header>`;
}
