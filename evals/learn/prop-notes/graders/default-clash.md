---
type: regex
target: { source: file, path: '.kitvas/kits/notes/kit.json' }
pattern: '^(?=[\s\S]*"name"\s*:\s*"DateField"\s*,\s*"category"\s*:\s*"[^"]*"(?:(?!"category")[\s\S])*?\{\s*"name"\s*:\s*"format"(?:(?!"name"\s*:)[\s\S])*?"description"\s*:\s*"(?:[^"\\]|\\.)*pattern)(?=[\s\S]*"name"\s*:\s*"DateField"\s*,\s*"category"\s*:\s*"[^"]*"(?:(?!"category")[\s\S])*?\{\s*"name"\s*:\s*"pattern"(?:(?!"name"\s*:)[\s\S])*?"description"\s*:\s*"(?:[^"\\]|\\.)*format)'
match: contains
---

The default of `pattern` clashes with a given `format`. The description of `format` names `pattern`, and the
description of `pattern` names `format`. A prop's default may hold braces and a description escaped quotes: the
pattern reads past both.
