# F8 — the refusal suffix on the response-cache key stays for now

## .the fork
`asAskLambdaCacheKeyOfRefusal` appends `::refusal=ConstraintError` to the key of a pass-through ask. `with-simple-cache` has one `serialize.key`, so the same key reaches the dedupe cache and the response cache. the dedupe needs the suffix (a rejection's class depends on the opt). the response cache does not, since only successes are cached. so an owner who writes under the default key is missed by every pass-through ask: it asks the peer each time, with no error and no log. the l3 reviewer named this a new defect.

options:
- **A. strip the suffix from the response-cache key with a per-ask key adapter, in this patch** — a pass-through ask then reads the owner's entry
- **B. keep the key as is; name the cost; decide with the per-ask response adapter** — the jsdoc of `asAskLambdaCacheKeyOfRefusal` already names the lost hits as a cost
- **C. a class-neutral throw at the `viaInvoke` boundary** — keeps the hits, and needs a marker that tells a peer refusal from a local `ConstraintError`

- **D. drop the suffix and its file; the shared in-flight promise rejects with the default class, and `viaInvoke` casts to the asked class once, outside the cache** (the second l3 reviewer's cure) — restores hits across both opts and keeps the owner's key contract. it needs a check that `LambdaEndpointRefusedError` carries the message and metadata a `ConstraintError` needs, and it rewrites the #77 design

## .taken
B, with the cost named at the opt, in the readme, in the dream, and pinned: `blackbox/local.askCache.acceptance.test.ts` `[case5] [t1]` asserts today's miss and says it flips red when the response cache reads the base key. D is the likelier cure, and it is the council's call.
- the suffix shipped in sdk-aws-lambda#77 and is not part of the 0.17 regression; a writable cache reads and writes the same suffixed key, so it is self-consistent
- A moves the response key off the dedupe key, which changes which entries a pass-through ask shares with a default ask. that is a contract change beside a cache fix, and it needs the decision about the per-ask adapter that would replace the mark files too
- caught in `.dream/v2026_12_10.cache.harden-the-read-only-road.md`

## .rework
clean. A is one key adapter in `asCachedExecutor` and a test that crosses `asAskLambdaCacheKeyOfRefusal` with a read-only cache.

## .confidence — 70%, why not higher
the reviewer says a one-line fix ships as a patch, and a read-only cache that is dead for pass-through callers is the same symptom class as the wish. the choice leans on a patch that stays the regression fix.

## .where
`src/domain.operations/askLambdaEndpoint/cache/asAskLambdaCacheKeyOfRefusal.ts`; the dream above

## .verdict
open
