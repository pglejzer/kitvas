#!/usr/bin/env bash
# Starts from the project of the neighbour case repo-folder (src/ds with Button, Card and Stack), makes it
# a git repository with one commit, then leaves a file of the person's own that is not committed. The skill
# looks for files an agent left outside .kitvas/ by what is new after the agents: a file that was there
# before them is the person's, and the graders hold that it is never called an agent's.
# Runs in the case workspace.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ ! -f "$HERE/../repo-folder/scaffold.sh" ]; then
  echo "scaffold: cannot find ../repo-folder/scaffold.sh beside this case" >&2
  exit 1
fi

bash "$HERE/../repo-folder/scaffold.sh"

printf '%s\n' 'node_modules/' > .gitignore
git init -q
git add -A
git -c user.name=eval -c user.email=eval@example.invalid commit -q -m start

printf '%s\n' 'Ask Dana about the card radius.' > notes-of-mine.txt
