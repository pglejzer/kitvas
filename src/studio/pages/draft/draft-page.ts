// `/drafts/<slug>`: the editor screen (plan 15, C4; plan 18, C8). The top bar picks the version,
// compare and the mode; the rail opens the left panel's panes; the canvas between the side panels
// frames the version at a width, in a state; the right panel holds its findings. The window never
// scrolls: the panes and the canvas do, each alone.

import { CHECKS, type ChecksFile, type Finding, readChecks } from '../../../checks/index.ts';
import {
  type Draft,
  type DraftStore,
  latestVersion,
  loadDraft,
  readOptions,
  readVersionBoard,
  sketchesOption,
  versionFolder,
  versionInfo,
} from '../../../drafts/index.ts';
import { DEFAULT_BREAKPOINTS, type KitStore, kitBreakpoints, readKit } from '../../../kit/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import {
  type DraftChoice,
  pickCards,
  pickCompare,
  pickOptions,
  pickState,
  pickVersion,
  pickView,
  pickWidth,
} from '../../views/draft-query.ts';
import { sourceNoun } from '../../views/kit-status.ts';
import {
  type DraftStatus,
  findingsFor,
  nextStep,
  type Place,
  partlyChecked,
  passedCount,
  versionStatus,
} from '../../views/status.ts';
import { addedNote } from '../added-mark.ts';
import { draftRows, draftsPane } from '../editor/drafts-pane.ts';
import { editMenu, editTexts } from '../editor/edit-panel.ts';
import { editBlock, editorBar } from '../editor/editor-bar.ts';
import { grip, leftSide, lockedNote, rail, rightSide } from '../editor/editor-side.ts';
import { openingLayout, openingMark } from '../editor/first-layout.ts';
import type { PageRequest } from '../gallery.ts';
import { type Html, html } from '../html.ts';
import { lastPicture } from '../library/picture.ts';
import { shareNotice } from '../share/notice.ts';
import { page } from '../shell.ts';
import type { Skin } from '../skin.ts';
import { kitName } from '../start/kit-name.ts';
import { trashTexts } from '../trash/trash-texts.ts';
import { craftPick } from './craft-board.ts';
import { choiceLink } from './draft-links.ts';
import { canvasTools, pills, stage } from './draft-stage.ts';
import { type FrameOrigin, frameSrc } from './frame-src.ts';
import { notesSection, type RunInput } from './notes.ts';
import type { OptionsInput } from './options-menu.ts';
import { originalPane } from './original-pane.ts';

export type DraftPageDeps = {
  drafts: DraftStore;
  kits: KitStore;
  t: Translate;
  skin: Skin;
  frame: FrameOrigin;
};

/**
 * What the project added to the draft's kit (plan 25, C8): the themes that come from the additions
 * and the mark's text, which names where the kit comes from. Nothing when the kit cannot be read.
 */
function additionsOf(
  t: Translate,
  kits: KitStore,
  id: string,
): NonNullable<OptionsInput['added']> & { source: string } {
  try {
    const loaded = readKit(kits, id);
    const source = sourceNoun(t, loaded.kit.source);
    const themes = loaded.themes.list.filter((theme) => theme.added).map((theme) => theme.id);
    return {
      themes,
      note: addedNote(t, source),
      proposed: themes.filter((theme) => (loaded.swaps[theme]?.length ?? 0) > 0),
      proposalNote: t('studio.edit.props.proposal', { source }),
      source,
    };
  } catch (error) {
    if (error instanceof KitvasError)
      return { themes: [], note: '', proposed: [], proposalNote: '', source: '' };
    throw error;
  }
}

/** The kit's breakpoints for the sizes menu; the default ones when the kit is gone or unreadable. */
function breakpointsOf(kits: KitStore, id: string): readonly number[] {
  try {
    return kitBreakpoints(readKit(kits, id).kit);
  } catch (error) {
    if (error instanceof KitvasError) return DEFAULT_BREAKPOINTS;
    throw error;
  }
}

/**
 * Where the version came from and what its checks could not do: the top of the Checks tab. A
 * version not checked is the pane's own line, with the button that runs the check.
 */
function checksLines(
  t: Translate,
  kit: string,
  built: boolean,
  checks: ChecksFile | undefined,
): Html {
  const lines: string[] = [];
  if (built) lines.push(t('studio.draft.kit', { kit }));
  if (checks) {
    const skipped = CHECKS.filter((name) => checks.checks[name] === 'skipped').map((name) =>
      t(`studio.check.${name}`),
    );
    if (skipped.length > 0) lines.push(t('studio.draft.skipped', { checks: skipped.join(', ') }));
    if (checks.findings.length === 0) lines.push(t('studio.draft.clean'));
  }
  return html`<div class="checks-lines">${lines.map((line) => html`<p>${line}</p>`)}</div>`;
}

type View = {
  deps: DraftPageDeps;
  request: PageRequest;
  draft: Draft;
  choice: DraftChoice;
  built: boolean;
  checks: ChecksFile | undefined;
  /** The compared version, `0` for a rework's original; `null` without compare. */
  compare: number | null;
};

/**
 * The cards of the canvas: the version, beside the compared one or a rework's original. Where the
 * editor can edit (not a craft draft), the board's things beside them (plan 30).
 */
function cards(view: View, editable: boolean): Html {
  const { deps, request, draft, choice, compare } = view;
  const { t } = deps;
  const slug = draft.slug;
  const board =
    editable && compare === null && draft.craft === undefined
      ? { board: readVersionBoard(deps.drafts, slug, versionFolder(choice.version)).things }
      : {};
  const target = (number: number) => ({ slug, version: number, state: choice.state });
  // Compare 0 is the original of a rework: a picture, not a built version.
  const original =
    compare === 0
      ? originalPane({
          t,
          store: deps.drafts,
          slug,
          title: draft.title,
          width: choice.width,
          score: view.checks?.rework ?? null,
        })
      : null;
  return stage({
    t,
    host: request.host,
    width: choice.width,
    view: choice.view ?? null,
    ...(choice.cards === undefined ? {} : { cards: choice.cards }),
    ...board,
    name: draft.title,
    version: choice.version,
    built: view.built,
    slug,
    src: frameSrc(deps.frame, request.host, {
      ...target(choice.version),
      ...(choice.options === undefined ? {} : { choice: choice.options }),
    }),
    original,
    compare:
      compare === null || compare === 0
        ? null
        : {
            version: compare,
            built: versionInfo(deps.drafts, slug, compare).built,
            src: frameSrc(deps.frame, request.host, target(compare)),
          },
  });
}

/** What the bar counts: the findings at the state and width shown, as the Checks pane lists them. */
function shownStatus(
  built: boolean,
  checks: ChecksFile | undefined,
  shown: Finding[],
  elsewhere: Place[],
): DraftStatus {
  if (!built) return { kind: 'notBuilt' };
  if (!checks) return { kind: 'notChecked' };
  const fix = shown.filter((finding) => finding.severity === 'fix').length;
  const away = elsewhere.some((place) => place.fix > 0) ? 'fix' : 'review';
  const status = {
    kind: 'checked',
    fix,
    review: shown.length - fix,
    ...(partlyChecked(checks) && { partly: true as const }),
  } as const;
  return elsewhere.length === 0 ? status : { ...status, away };
}

/**
 * What the Checks pane shows of the check itself: when the check last ran (the newest screenshot
 * of the version's `build/shots`, which only a check writes; a rebuild after an edit rewrites
 * `build/json`, so that folder would say "just now" for an old check; none without a browser), the
 * rules that passed, and whether the full check can be started from here (the latest version, in
 * the editor).
 */
function runInput(
  deps: DraftPageDeps,
  slug: string,
  version: number,
  checks: ChecksFile | undefined,
  editable: boolean,
): RunInput {
  const shots = `${versionFolder(version)}/build/shots`;
  const at = checks ? deps.drafts.modifiedAt(slug, shots) : undefined;
  return {
    canRun: editable,
    ranAt: at === undefined ? null : at.getTime(),
    passed: checks ? passedCount(checks) : null,
  };
}

/** `main`'s data (C4): what the page's scripts read of the view, and whether it can be edited. */
function mainAttrs(view: View, editable: boolean): Html {
  const { choice, compare } = view;
  const compared = compare === null || compare === 0 ? '' : html` data-compare="${compare}"`;
  // A width other than the three the checks run at: the card shows it, the marks stay hidden.
  const custom = choice.view === undefined ? '' : html` data-view="${choice.view}"`;
  const edit = editable ? html` data-edit-panel` : '';
  return html` data-draft="${view.draft.slug}" data-version="${choice.version}" data-state="${choice.state}" data-width="${choice.width}"${compared} data-mode="preview"${custom}${edit}`;
}

export function draftPage(deps: DraftPageDeps, slug: string, request: PageRequest): string {
  const { t } = deps;
  const draft = loadDraft(deps.drafts, slug);
  const version = pickVersion(request.query, draft);
  const info = versionInfo(deps.drafts, slug, version);
  const compare = pickCompare(request.query, draft, version);
  const custom = pickView(request.query);
  const shownCards = pickCards(request.query);
  const picked: DraftChoice = {
    version,
    state: pickState(request.query, info.states),
    width: pickWidth(request.query),
    ...(compare === null ? {} : { compare }),
    ...(custom === null ? {} : { view: custom }),
    ...(compare === null && shownCards > 1 ? { cards: shownCards } : {}),
  };
  const options = readOptions(deps.drafts, slug, versionFolder(version));
  const differ = pickOptions(request.query, options);
  const choice: DraftChoice = {
    ...picked,
    ...(Object.keys(differ).length === 0 ? {} : { options: differ }),
  };
  const checks = info.built ? readChecks(deps.drafts, slug, version) : undefined;
  const view: View = { deps, request, draft, choice, built: info.built, checks, compare };
  const { shown, elsewhere: places } = findingsFor(checks, choice.state, choice.width);
  // A place is named by its state's label, as the states menu names it, never by its id.
  const elsewhere = places.map((place) => ({
    ...place,
    label: info.states.states.find((state) => state.id === place.state)?.label ?? place.state,
  }));
  const latest = latestVersion(draft);
  const next = nextStep(versionStatus(info.built, checks), slug, latest);
  const link = choiceLink(draft, choice);
  const block = editBlock({ built: info.built, version, latest, compare });
  const editable = block === null;
  const kit = kitName(deps.kits, draft.kit.id).name;
  const additions = additionsOf(t, deps.kits, draft.kit.id);

  const status = shownStatus(info.built, checks, shown, places);
  const sketches = draft.versions
    .map((entry) => entry.number)
    .filter((number) => sketchesOption(deps.drafts, slug, number));
  const bar = editorBar({ t, draft, choice, link, latest, sketches, block, status });
  const sides = {
    t,
    locked: block === null ? null : lockedNote({ t, block, link, latest, slug }),
    checks: html`${checksLines(t, kit, info.built, checks)}${notesSection({ t, shown, elsewhere, link, next, waived: checks?.waived ?? [], total: checks?.summary, run: runInput(deps, slug, version, checks, editable) })}`,
    drafts: draftsPane(t, draftRows(deps, request.host), slug, new Date()),
    sketches: craftPick(t, draft),
    timeline: info.built && compare === null,
  };
  const canvas = html`<section class="stage-canvas" data-shell="canvas" aria-label="${t('studio.edit.shell.canvas')}">${cards(view, editable)}${pills({ t, choice, states: info.states, link, breakpoints: breakpointsOf(deps.kits, draft.kit.id), options, added: additions })}${canvasTools(t)}</section>`;
  const body = html`<main class="draft-page side-screen"${mainAttrs(view, editable)}>${openingMark(request.nonce)}${bar}<div class="side-body">${rail(t)}${leftSide(sides)}${grip(t, 'left')}${canvas}${grip(t, 'right')}${rightSide(sides)}${openingLayout(request.nonce)}</div>${editMenu(editable)}${block === 'compare' ? '' : shareNotice(t, slug, draft.title, lastPicture(deps, request.host, slug, version)?.src ?? null)}${editTexts({ t, nonce: request.nonce, kit, source: additions.source })}${trashTexts({ t, nonce: request.nonce })}<script type="module" src="/assets/draft.js"></script></main>`;
  return page({
    title: draft.title,
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: null },
    chrome: 'screen',
    body,
  });
}
