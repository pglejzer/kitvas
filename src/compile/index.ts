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
// The trial of the examples the catalog draws.
export type { Drawing, Trial, Tried, Variant } from './domain/front/react/trial.ts';
export {
  chosenExamples,
  firstRound,
  inChain,
  nextRound,
  PROVIDER_SAMPLE,
  providerSample,
} from './domain/front/react/trial.ts';
export * from './domain/ir.ts';
export type * from './ports/source.ts';
export type * from './ports/types.ts';
