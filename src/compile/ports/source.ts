// The compiler's port: the package it reads, and each front end's parser, loaded only when that
// front end reads the package.

import type { AngularParser } from '../domain/source.ts';

export type { AngularParser, PackageSource } from '../domain/source.ts';

/** Each front end's parser, loaded only when that front end reads the package. */
export type Parsers = { angular(): Promise<AngularParser> };
