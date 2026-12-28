// Public API of the compile module: the IR, the back end's description of a package and the
// compile use case. Nothing here imports outside src/compile.

// The compile use case and its ports.
export * from './app/compile.ts';
export { describeSource } from './app/describe-source.ts';
// The IR and the back end.
export * from './domain/back/describe.ts';
export { keptInPlace } from './domain/back/in-place.ts';
export * from './domain/back/measured.ts';
export type * from './domain/described.ts';
export { liftHooks } from './domain/front/react/hook-lines.ts';
export { importable } from './domain/front/react/modules.ts';
export { outerHelpers } from './domain/front/react/outer.ts';
export { PROVIDER_NAME } from './domain/front/react/providers.ts';
export { inChain } from './domain/front/react/trial/chains.ts';
export { endRound, wholeFamily } from './domain/front/react/trial/end-rounds.ts';
// The trial of the examples the catalog draws.
export { familyOf } from './domain/front/react/trial/family.ts';
export { standsLoose } from './domain/front/react/trial/html-content.ts';
export { boxRound, elementRound, partRound } from './domain/front/react/trial/late-rounds.ts';
export { putFirst, tidyRound } from './domain/front/react/trial/tidy.ts';
export type {
  Act,
  Drawing,
  Phase,
  Round,
  Trial,
  Tried,
  Variant,
} from './domain/front/react/trial/trial.ts';
export {
  firstRound,
  nextRound,
  PROVIDER_SAMPLE,
  providerSample,
} from './domain/front/react/trial/trial.ts';
export {
  asWritten,
  chosenExamples,
  landed,
  lateUnmarked,
  openedUnmarked,
  openOf,
  renderedOf,
  shownIn,
  unmarkedCandidates,
} from './domain/front/react/trial/verdicts.ts';
export { inWords } from './domain/front/react/words.ts';
// What is read of a Vue package without running it, and the text of its kit's files.
export type { VueFacts } from './domain/front/vue/facts.ts';
export { type AppUse, type VueFolderFiles, vueFiles } from './domain/front/vue/files.ts';
export { readVueFolder, type VueFolder } from './domain/front/vue/folder.ts';
export {
  importedFile,
  readsVue,
  sheetPackages,
  vueModules,
  vueStyles,
} from './domain/front/vue/front.ts';
export { type VueWords, vueWords } from './domain/front/vue/words.ts';
export * from './domain/ir.ts';
export type * from './ports/source.ts';
export type * from './ports/types.ts';
