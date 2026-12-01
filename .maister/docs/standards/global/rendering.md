## Rendering Drafts

### Draft Code Never Runs in Node

A draft's code is compiled alone and read as text, never executed in Node. Element ids are `<file>:<tag>/<tag>` with no line numbers, so they survive edits. Never add Babel or a transform that moves code. When the build output changes shape, bump `OUTPUT_FORMAT` or `CATALOG_FORMAT`.
