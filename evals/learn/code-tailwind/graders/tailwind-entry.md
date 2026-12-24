---
type: regex
target: { source: file, path: '.kitvas/kits/acme/kit.json' }
pattern: '"tailwind"\s*:\s*\{[^}]*"entry"\s*:\s*"src/styles/app\.css"'
match: contains
---

The kit builds with the project's own Tailwind: `runtime.styles.tailwind.entry` names the project's Tailwind file.
