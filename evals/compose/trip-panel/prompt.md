---
name: compose-trip-panel
tags: [slow]
runs: 1
max_turns: 150
timeout_seconds: 2400
allowed_tools: [Skill, Bash, Read, Write, Edit, Glob, Grep, Agent]
---

Design the booking panel for our day trips: one single big panel, not a page of several sections, because everything in it belongs together. In it: a photo gallery of the five trips (the photos are in photos/), our Badge on each trip saying Open or Almost full, the chosen trip's name, price and short description, the timetable of the day, what is included, extras to add with their prices, a running total, the guide, two reviews, the meeting point, the cancellation terms, and a booking form with name, email and a button. Picking a trip or an extra updates the rest. Our team looks after these parts one by one later, so give each its own file: the gallery, the trip's facts, the timetable, what is included, the extras, the total, the guide with the reviews, the meeting point with the terms, and the form. Name the draft "tours". Don't ask me questions: use sensible defaults for anything missing and just build it.
