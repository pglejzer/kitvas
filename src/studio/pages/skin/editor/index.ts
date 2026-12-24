// The editor screen's part of the skin, one file per area so no two areas share a file.

import { SKIN_EDITOR_ASK } from './canvas/ask.ts';
import { SKIN_EDITOR_BOARD_TOOLS } from './canvas/board-tools.ts';
import { SKIN_EDITOR_CARRY } from './canvas/carry.ts';
import { SKIN_EDITOR_COMPARE } from './canvas/compare.ts';
import { SKIN_EDITOR_LENS } from './canvas/lens.ts';
import { SKIN_EDITOR_NAVIGATION } from './canvas/navigation.ts';
import { SKIN_EDITOR_OPTIONS } from './canvas/options.ts';
import { SKIN_EDITOR_SELTOOLS } from './canvas/seltools.ts';
import { SKIN_EDITOR_STAGE } from './canvas/stage.ts';
import { SKIN_EDITOR_COMMENTS } from './left/comments.ts';
import { SKIN_EDITOR_DRAFTS } from './left/drafts.ts';
import { SKIN_EDITOR_INSERT } from './left/insert.ts';
import { SKIN_EDITOR_LAYERS } from './left/layers.ts';
import { SKIN_EDITOR_NOTES } from './left/notes.ts';
import { SKIN_EDITOR_SCREENS } from './left/screens.ts';
import { SKIN_EDITOR_VERSIONS } from './left/versions.ts';
import { SKIN_EDITOR_WHY } from './left/why.ts';
import { SKIN_EDITOR_ARRANGE } from './right/arrange.ts';
import { SKIN_EDITOR_CHANGES } from './right/changes.ts';
import { SKIN_EDITOR_CHECKS } from './right/checks.ts';
import { SKIN_EDITOR_CLAUDE } from './right/claude.ts';
import { SKIN_EDITOR_PROPS } from './right/props.ts';
import { SKIN_EDITOR_PROPS_CONTROLS } from './right/props-controls.ts';
import { SKIN_EDITOR_SKETCHES } from './right/sketches.ts';
import { SKIN_EDITOR_WORK } from './right/work.ts';
import { SKIN_EDITOR_BAR } from './shell/bar.ts';
import { SKIN_EDITOR_BODY } from './shell/body.ts';
import { SKIN_EDITOR_OVERLAYS } from './shell/overlays.ts';
import { SKIN_EDITOR_PHONE } from './shell/phone.ts';
import { SKIN_EDITOR_SHARE } from './shell/share.ts';

/** Each area's rules under its file's name; the tests check every one. */
export const EDITOR_PARTS = {
  bar: SKIN_EDITOR_BAR,
  body: SKIN_EDITOR_BODY,
  stage: SKIN_EDITOR_STAGE,
  lens: SKIN_EDITOR_LENS,
  options: SKIN_EDITOR_OPTIONS,
  ask: SKIN_EDITOR_ASK,
  seltools: SKIN_EDITOR_SELTOOLS,
  compare: SKIN_EDITOR_COMPARE,
  'board-tools': SKIN_EDITOR_BOARD_TOOLS,
  navigation: SKIN_EDITOR_NAVIGATION,
  carry: SKIN_EDITOR_CARRY,
  drafts: SKIN_EDITOR_DRAFTS,
  screens: SKIN_EDITOR_SCREENS,
  layers: SKIN_EDITOR_LAYERS,
  versions: SKIN_EDITOR_VERSIONS,
  insert: SKIN_EDITOR_INSERT,
  why: SKIN_EDITOR_WHY,
  notes: SKIN_EDITOR_NOTES,
  comments: SKIN_EDITOR_COMMENTS,
  props: SKIN_EDITOR_PROPS,
  'props-controls': SKIN_EDITOR_PROPS_CONTROLS,
  arrange: SKIN_EDITOR_ARRANGE,
  changes: SKIN_EDITOR_CHANGES,
  checks: SKIN_EDITOR_CHECKS,
  claude: SKIN_EDITOR_CLAUDE,
  work: SKIN_EDITOR_WORK,
  sketches: SKIN_EDITOR_SKETCHES,
  overlays: SKIN_EDITOR_OVERLAYS,
  share: SKIN_EDITOR_SHARE,
  // Last, so the phone's rules come after every rule they change.
  phone: SKIN_EDITOR_PHONE,
};

export const EDITOR_RULES = Object.values(EDITOR_PARTS).join('');
