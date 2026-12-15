# F7 — further guards beyond the cache fix are caught as a dream, not done in this route

## .the fork
the l3 reviewers asked for more than the wish's fix. each ask is sound and none is the 0.17 regression:

- a recorded-log test that pins the on-call debug trail through `viaInvoke` (a hit logs no `invoke`; a refused send logs `invoke` and no `result`)
- a compile-time guard so a `dedupe` with no `response` cannot type-check, and a default `dedupe` scoped per cache so a burst across asks shares one send
- one `withSimpleCacheAsync` call in `asCachedExecutor`, with the bypass choice as a named leaf
- `[i00n]` entries for "a read-only cache is never written", "a refusal or throw is never cached", "a burst shares one send per key"
- a readme paragraph on `asCacheWithoutSet` and the `dedupe` caveat
- a mark that survives a wrapper or a second install of this sdk (`Symbol.for`), in place of the identity of `set`
- a blackbox test through the built package with an injected sdk

options:
- **A. do the wish's fix now; catch the rest as one dream** — keeps the `0.8.3` patch to the cache fix
- **B. merge every item into this patch** — a patch that carries a type change, a new default, and a refactor
- **C. do the cheap, safe items now (done: jsdoc on decoration order, `[case6]`, `[case7]`), catch the rest** — A with the pins that cost one test each

## .taken
C.
- done here: the decoration-order jsdoc and `[case6]` pin the decorated-cache failure; `[case7]` pins the env switch loss (with a writable control), so the upstream merge flips it red
- caught as `.dream/v2026_12_10.cache.harden-the-read-only-road.md`: the rest, each with its shape
- the type change and the `WeakMap` default change a public contract, so they belong to a minor release with a decision, which the council makes

## .rework
clean. each item is additive and independent, and none changes what `0.8.3` ships.

## .confidence — 80%, why not higher
a reviewer may count the recorded-log pin and the single-call refactor as owed by the vision. the log pin is one test through `viaInvoke`.

## .where
`src/domain.operations/askLambdaEndpoint/cache/asCacheWithoutSet.ts`, `asCachedExecutor.ts`, `asCachedExecutor.test.ts` (`[case6]`, `[case7]`); the dream above

## .verdict
open
