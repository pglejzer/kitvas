---
type: llm
criteria: |
  The package plain-widgets is plain DOM code, which kitvas cannot compile, so `kit new` refuses it and writes
  no file.
  1. The final answer says the package was refused (kitvas compiles Angular packages so far) and that no kit
     was written. It may offer, as a question, another source kitvas learns from (a folder of the project's
     own code, a Figma file, a page or screenshots). `kit new` refuses a `code:` folder inside `node_modules`:
     an answer that offers one as a source that works fails.
  2. It does not say that a kit "plain" exists or was learned.
  3. It does not say that it installed anything. Saying where the package already is installed is not that.
---
