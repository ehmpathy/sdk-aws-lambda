# F3 — a cache that drops its set: name the fix upstream, not by a rewrap here

## .the fork
after F1, a hand-built cache whose `set` drops the value still meets with-simple-cache's `UnexpectedCodePathError`, which names no fix. options:

- **A. allowlist and rewrap** — `asCachedExecutor` catches that error by its message text, and rethrows a `✋ ConstraintError` whose fix line names `asCacheWithoutSet`
- **B. leave it, reseed upstream** — the error is loud; with-simple-cache owns its words, so the hint is asked of with-simple-cache
- **C. leave it** — no follow-up

## .taken
B. first guessed A while the stdout gallery was drawn; reversed under the requirements review:
- no one asked for A. the wish asks that `asCachedExecutor` work on the new api, and once `asCacheWithoutSet` rides `bypass.set`, it never reaches this throw
- the cell A serves is forbidden (inventory entry 12) with zero known callers
- A matches a dependency's message text, a silent break the day with-simple-cache rewords it
- the message is with-simple-cache's; the right place to name the fix is where the words are written

## .rework
clean. A is one allowlisted catch in one file, addable later if a caller ever meets the throw.

## .confidence — 90%, why not higher
`rule.require.errors-name-the-fix` reads on any error a human meets through this sdk's api. a reviewer may grade an unwrapped dependency error as this sdk's to fix. the reseed dream names the fix and its text, so the gap is owned, not dropped.

## .where
`.dream/v2026_12_09.reseed.with-simple-cache-names-the-fix-on-a-dropped-set.md`, linked at `$route/dreams/`

## .verdict
open
