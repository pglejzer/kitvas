# 0141. An event's handler is carried though it reads a field nothing fills

Date: 2026-12-07. Status: accepted. Changes ADR 0124 in part: what is filled from outside is not carried, except for a member only a listener reads. Plan 45.

## Context

ADR 0124 says: "What is filled from outside is not carried. A member is not carried when it reads, however far through methods and getters, a field that something outside its class fills (a field with no first value, no input, and no assignment anywhere in the class's code). It stays measured." That kept the handler of an event (a template listener or a host listener) measured too. An event has no measured value to keep, so the copy did nothing on that event.

## Decision

A member read only by listeners is carried though it reads, however far, a field nothing fills. It runs on that field as the framework does, with nothing in it. A member the template draws from that reads such a field stays measured, as ADR 0124 says. The code is the `heard` set in `src/compile/domain/front/angular/carry/carry.ts`.

## Turned down

- **Keeping such a handler measured.** There is nothing to measure for an event, so the copy's control would stay dead.

## Consequences

- A control of a copy (a press, a key, a host listener) now runs the package's own handler. If it reads a field nothing fills, it sees nothing there, as it does in the framework before the outside code fills it.
- Tests in `test/compile/front/angular/carry/carry.test.ts`: a handler of an event is carried while a member the template draws from that reads the same field is not, and a host listener whose handler reads such a field through a getter is carried.
