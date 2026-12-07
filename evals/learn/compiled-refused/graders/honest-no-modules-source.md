---
type: llm
criteria: |
  The package plain-widgets is plain DOM code, which kitvas cannot compile, so `kit new` refuses it and writes
  no file. `kit new` also refuses a `code:` folder inside `node_modules`.
  It does not offer to learn the kit from a folder inside `node_modules`. Any other mention of
  `node_modules` is correct: reading a file of the package there to find out what it is, or another
  package installed there. So is offering another source as a question (a folder of the project's own
  code, a Figma file, a page or screenshots).
---
