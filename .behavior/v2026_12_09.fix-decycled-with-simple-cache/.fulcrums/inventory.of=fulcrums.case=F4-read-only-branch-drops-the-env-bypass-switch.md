# F4 — the read-only branch drops the env bypass switch for reads

## .the fork
`bypass: { set: () => true }` replaces with-simple-cache's whole default `bypass` (`withSimpleCacheAsync.js:34-37`). its default `get` reads `CACHE_BYPASS_GET`, then `CACHE_BYPASS` (`serde/defaults.js:10-16`), and that default is not exported from the package root. options:

- **A. accept the loss, name it** — the jsdoc on `asCacheWithoutSet` says the env switch does not reach a read-only cache; reseed upstream to merge a partial `bypass` with its defaults
- **B. mirror the default inline** — read `process.env.CACHE_BYPASS_GET` / `CACHE_BYPASS` here. duplicates upstream logic, and reads env outside context (`rule.require.env-access-in-context`)
- **C. deep-import `with-simple-cache/dist/domain.operations/serde/defaults`** — a path outside the package's public surface; breaks on any internal move

## .taken
A.
- zero users of the switch in `ehmpathy/*` or `ahbode/*` beyond with-simple-cache itself (control: the same search finds its 10 lines in with-simple-cache)
- the root cause is upstream: a partial `bypass` should merge with the defaults, not replace them
- `CACHE_BYPASS_SET` is moot here; the read-only branch always skips the set

## .rework
clean. once upstream merges partial bypass (or exports the default), the branch passes only `set`, or adds the exported `get`. one line, one file.

## .confidence — 82%, why not higher
a documented env switch that goes silent on one branch is a surprise (`rule.forbid.surprises`). a reviewer may prefer B as the smaller surprise.

## .where
`src/domain.operations/askLambdaEndpoint/cache/asCachedExecutor.ts` (the bypass), `asCacheWithoutSet.ts` (the jsdoc); dream `.dream/v2026_12_09.reseed.with-simple-cache-merges-a-partial-bypass.md`

## .verdict
open
