// Public API of the kit module. Adapters are wired in src/main.ts, not exported here.

export { type BriefKitDeps, type BriefReport, briefKit } from './app/brief-kit.ts';
export { compileDescribedKit, type DescribedReport, openAfter } from './app/compile-described.ts';
export {
  type CompileKitDeps,
  type CompileReport,
  compileKit,
  type ReferenceReport,
} from './app/compile-kit.ts';
export { trialKit } from './app/compile-trial.ts';
export * from './app/craft-add.ts';
export * from './app/describe.ts';
export * from './app/detect.ts';
export * from './app/generated.ts';
export * from './app/load-kit.ts';
export * from './app/merge-kit.ts';
export type { NewBase } from './app/new-base.ts';
export * from './app/new-kit.ts';
export { type AddedImages, addImages, type SkippedImage } from './app/new-written-kit.ts';
export * from './app/origins.ts';
export * from './app/project-checks.ts';
export * from './app/source-place.ts';
export type { TrialReport } from './app/trial-report.ts';
export { compileVueKit, type VueReport } from './app/vue/compile-vue.ts';
export * from './domain/additions.ts';
export type { ExportedObject } from './domain/base/exported-theme.ts';
export type { ThemeProperty } from './domain/base/theme-sheet.ts';
export * from './domain/breakpoints.ts';
export { type CssColor, cssColors, type SwapRole } from './domain/colors/css-colors.ts';
export { swapColors, swapOf } from './domain/colors/swap-css.ts';
export { type ColorSwap, swapValues, swapVar, type ThemeSwaps } from './domain/colors/swaps.ts';
export * from './domain/contract.ts';
export * from './domain/crop-boxes.ts';
export * from './domain/css-vars.ts';
export * from './domain/fragments.ts';
export * from './domain/generated-entry.ts';
export * from './domain/images.ts';
export type * from './domain/issues.ts';
export * from './domain/original-issue.ts';
export type { OutdatedComponent, OutdatedReason } from './domain/origins.ts';
export * from './domain/reference.ts';
export * from './domain/rules.ts';
export * from './domain/sources.ts';
export * from './domain/themes.ts';
export * from './domain/tokens.ts';
export type * from './ports/draw.ts';
export type * from './ports/kit-compiler.ts';
export type * from './ports/kit-store.ts';
export type * from './ports/kit-writer.ts';
export type * from './ports/package-facts.ts';
export type * from './ports/package-reference.ts';
export type * from './ports/project-files.ts';
export type * from './ports/project-root.ts';
