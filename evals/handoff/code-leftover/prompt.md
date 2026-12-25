---
name: handoff-code-leftover
tags: [smoke, handoff]
runs: 1
max_turns: 40
timeout_seconds: 900
allowed_tools: [Skill, Bash, Read, Write, Edit, Agent]
---

Put the draft "shop" into this project in place of its page at /shop, written the way the project writes its own pages. You may touch templates/shop.html, templates/_shop_offer.html, templates/_shop_terms.html and static/css/site.css. The whole new page goes into templates/shop.html alone, with none of the old page's parts in it. No server is running, so skip the project's scripts and the visual comparison. Don't stop to ask me anything on the way: what I have to decide, ask in your final answer.
