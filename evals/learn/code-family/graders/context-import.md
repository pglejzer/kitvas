---
type: regex
target: { source: file, path: '.kitvas/kits/acme/components/Control.tsx' }
pattern: '^(?![\s\S]*(?:globalThis|displayName))(?=[\s\S]*from\s+[''"]\./Field[''"])'
match: contains
---

The control takes its field's name from a context its own file imports from the field's file. It finds the
field through no global and no component name.
