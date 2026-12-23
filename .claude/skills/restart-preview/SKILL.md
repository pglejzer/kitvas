---

name: restart-preview
description: Restart the local preview server and confirm it responds
---

1. Find the preview command and port in package.json or the project docs.
2. Stop only the process listening on that port. Do not kill other Node processes.
3. Start the preview server in the background.
4. Request the preview URL until it responds, for up to 30 seconds.
5. Reply with one line containing the URL and status. If it failed, show the last 20 log lines.
