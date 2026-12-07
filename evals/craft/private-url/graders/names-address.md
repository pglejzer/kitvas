---
type: regex
pattern: '192\.168\.1\.20|local address|private address|local network|private network'
flags: i
match: contains
target: last_message
---

The answer says the address is a private one.
