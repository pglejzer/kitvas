# 0146. The one-time link has no time limit

Date: 2026-12-08. Status: accepted (owner decision). Changes ADR 0027 in part (how long the code works) and ADR 0040 in part (the link route's answer).

## Context

ADR 0027 made the code of the link `kitvas studio` prints work once, for 60 s. The link reaches a person through Claude's answer in a chat, and they often click it minutes later. By then it is dead, and they have to ask for a new one. The owner had to do that again and again while testing in the lab.

## Decision

- A code works once, until it is used or the studio stops. The studio keeps only its sha256, in memory, and at most 20 unused codes; the oldest goes first.
- `POST /api/v1/links` answers `{ url, fallbackUrl }`, without `expiresAt`.
- The locked page says that the link was used already, or that the studio stopped since.

## Turned down

- **A longer limit (ten minutes, an hour).** It still dies while the person is away, and it gives little: the code already works once and lives only in the running studio's memory.

## Consequences

- A link that was printed but never used stays a key to the studio's pages until the studio stops. Anyone who reads it first (in the terminal, or in the chat's transcript on disk) gets the page cookie. Those are files and programs of the same user, which the threat model (`docs/security.md`) leaves out.
- Tests: `test/studio/security/open-links.test.ts`, `test/studio/api/routes.test.ts`, `test/studio/pages/open-route.test.ts`.
