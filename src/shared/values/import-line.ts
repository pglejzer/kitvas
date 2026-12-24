// The one pattern for an import line of a draft's code, as the ds check and the copy of a section
// read it.

/**
 * `import [type] [clause from] 'source'` at the start of a line. The clause starts at a character
 * that is no space and one space stands before `from`, so no two parts can share a run of spaces:
 * a draft is not trusted, and a pattern that tries every split never ends.
 */
export const IMPORT_LINE =
  /^[ \t]*import\s+(type\s+)?(?:([\w$*{},][\w$*{}\s,]*?)\sfrom\s+)?['"]([^'"]+)['"]/gm;
