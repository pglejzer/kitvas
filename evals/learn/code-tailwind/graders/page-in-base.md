---
type: regex
target: { source: file, path: '.kitvas/kits/acme/styles/page.css' }
pattern: '^(?=[\s\S]*\bbody\b)\s*(?:/\*[\s\S]*?\*/\s*)*@layer\s+base\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*$'
match: contains
---

The page sheet is one `@layer base` block that holds the `body` rules, so Tailwind's utilities win over them.
