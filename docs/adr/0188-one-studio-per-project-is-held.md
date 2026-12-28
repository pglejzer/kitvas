# 0188. One studio per project is held

Date: 2026-12-28. Status: accepted. Changes ADR 0023 in part.

## Context

ADR 0023 says a project has one studio, and accepts that two `kitvas studio` commands at the same moment start two: the later state file wins and the other studio runs on, unseen by `kitvas studio stop`. In a trial of two such commands, one round ended with `STUDIO_START_FAILED` although a studio ran, and the other left two studios. Later code counts on one: the studio is the only writer of a draft's requests, and a page open in the unseen studio misses what the other one changes.

## Decision

- **The state file is made, never written over, by a studio that starts.** The state is written beside it and linked to its name. The system makes the link or refuses it in one step, so of two studios one gets the file, and nobody reads it half written.
- **A studio that finds the file asks the one it names.** When that one runs, of any version, the new one writes a line to the log and ends itself. The file of a studio that is gone, or one that does not read, is removed and the claim made again.
- **`kitvas studio` takes any studio of its version that answers,** not only the one it started. `started` is true only for its own.
- **The ports are kept only after the claim,** so the address kept for the project is that of the studio that runs.

## Turned down

- **A check just before the write.** It makes the window smaller and leaves it open: both studios look, find nothing and write.
- **A lock file beside the state file.** It would be a second file that a crash leaves behind, with the same question of whether its owner still runs.
- **The later file wins and the other studio notices.** It would have to watch the file, and the first command would already have given out the address of a studio that is about to end.

## Consequences

- The data folder must be on a file system with hard links, as NTFS, APFS and the usual ones of Linux are. On one without them, such as exFAT, the studio does not start and its log names the error.
- Two commands of different kitvas versions at the same moment: the version that claims second fails with `STUDIO_START_FAILED`. Its next run stops the other studio and starts its own, as ADR 0023 says.
- Two studios that remove the same dead file at once could still both start, if one claims the project in the instant between the other's last look at the file and its removal. `kitvas studio` removes such a file before it starts a studio, so this takes two `kitvas studio serve` run by hand, or a file that does not read.
