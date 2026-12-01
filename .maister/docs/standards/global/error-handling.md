## Error Handling

### Clear User Messages

An error shown to a user or returned to an API caller says what went wrong and, for rejected input, which field and what it accepts. It carries no stack trace, raw exception or database message, internal path or secret: log those instead.

### Catch Only to Act

Catch an error only where the code can act on it: recover, or rethrow it as a `KitvasError` with a code the caller can tell apart. Let the rest reach one handler at the boundary (the CLI entry, the studio's request handler) that reports the failure. A bare `catch {}` that returns a default is allowed only when reading something optional whose absence is normal (a missing file, a package that is not installed): the default means "absent", and nothing is logged. Never return a default that hides any other failure.

```ts
} catch {
  return false; // not installed here
}
```

### Retry with Backoff

Retry a call to another service only for a transient failure (a timeout, 429, 503) and only when the operation is idempotent or carries an idempotency key. Cap the attempts, back off exponentially with jitter, retry in one layer only (not around a client that already retries), and give every remote call a timeout.

### Resource Cleanup

Release what a change opens (a file, a pooled connection, a lock, a listener, a timer, a subscription) on every path, errors and early returns included: use the language's scoped form (`with`, `using`, try-with-resources, `defer`) or the framework's cleanup hook, not a close call an exception can skip.

### Typed Errors With Registered Codes

A failure is thrown as a `KitvasError` (a `RequestError` in the studio's request handling) carrying a code, never an error written by hand. A new code goes into `src/shared/errors/errors.ts` with its message.
