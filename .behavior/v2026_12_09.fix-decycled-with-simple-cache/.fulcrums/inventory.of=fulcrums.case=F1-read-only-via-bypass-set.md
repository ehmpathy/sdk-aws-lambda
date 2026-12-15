# F1 — read-only intent rides `bypass.set`, recognized by the identity of the no-op `set`

## .the fork
with-simple-cache 0.17 re-reads a key after it sets it, and throws when the read is empty. `asCacheWithoutSet` makes `set` a no-op, so every miss throws. four ways to fix it:

- **A. mark by set identity + bypass** — `asCacheWithoutSet` uses one module-level no-op as `set`; `isCacheWithoutSet` checks `cache.set === setOfCacheWithoutSet`; `asCachedExecutor` passes `bypass: { set: () => true }` for such a cache. the wrapper returns the answer before any set (`withSimpleCacheAsync.js:95-96`)
- **B. mark by a `WeakSet` + bypass** — same bypass, but identity of the cache object. a spread (`{ ...asCacheWithoutSet(c) }`) drops the mark, and the 0.17 throw returns
- **C. shadow write** — the no-op `set` keeps the value in memory so the re-read finds it. later asks then hit the shadow: a read-only cache silently becomes a write cache
- **D. new contract** — replace `asCacheWithoutSet` with an option, e.g. `cache: { response, write: false }`. a break of a public export

## .taken
A. it fixes the cause (a no-op set that claims to be a cache) through the wrapper's own documented lever, keeps the public contract, survives a spread (the spread copies the same function reference), and adds no key to the cache object. B was the first guess; A beats it on the spread case at no cost. C changes semantics. D breaks an export for no caller's gain.

## .rework
clean. A is one module-level const, one predicate, and one branch in `asCachedExecutor`. a move to D later deprecates one export; no caller is hardened against A.

## .confidence — 92%, why not higher
- a consumer who wraps `asCacheWithoutSet`'s output with their own `set` loses the mark, by design: their `set` is then the one that runs. if it is a no-op too, that is inventory entry 12 (forbidden), and it fails loud
- the predicate leans on reference equality of a function. sound in one module graph; two copies of sdk-aws-lambda in one install would each have their own no-op. the cache and the executor come from the same import in practice

## .where
`src/domain.operations/askLambdaEndpoint/cache/asCacheWithoutSet.ts` · `asCachedExecutor.ts`

## .verdict
open
