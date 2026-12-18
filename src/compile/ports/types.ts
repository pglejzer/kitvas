// The type reader's port: it answers what a package's or a project's types say about its exports.

import type { ReadTypes, TypeRequest } from '../domain/type-facts.ts';

export type {
  DocTag,
  ExportFacts,
  PropFacts,
  ReadTypes,
  TypeFacts,
  TypeKind,
  TypeRequest,
} from '../domain/type-facts.ts';

export type TypeReader = (request: TypeRequest) => Promise<ReadTypes>;
