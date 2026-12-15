# F6 — the cache road is proven at unit grain, with a fake peer

## .the fork
`rule.require.test-coverage-by-grain` asks an integration test of an orchestrator and an acceptance test with a snapshot of a contract. `asCachedExecutor` composes the wrapper, the predicate, and the executor, and `asCacheWithoutSet` is a public export. the approved vision chose unit grain, with a fake `send` injected through `context.sdkLambda`. options:

- **A. unit grain with a fake peer, plus a deployed acceptance case in the verification stone** — fast, hermetic, runs in `test:unit`; the acceptance proof is caught as a dream
- **B. rename the executor test to `.integration.test.ts`** — the fake peer is in memory, so it needs no credential; it would move the file to the grain the rule names, and out of the fast unit run
- **C. add a local blackbox test now** — a local acceptance test may not mock, and the local harness serves the api gateway road only, so the invoke road has no peer to call

## .taken
A.
- the vision named unit grain with this fake, and the extant `askLambdaEndpoint.refusal.test.ts` proves the same road the same way
- the fake peer is an injected dependency, not a mock of a module, so `rule.forbid.unit.remote-boundaries` is met: no file, network, or database call
- the orchestrator rule grades at nitpick, and the contract rule's acceptance proof needs a deployed lambda, which the verification stone owns
- caught as a dream: `.dream/v2026_12_10.cache.accept-a-read-only-cache-on-a-deployed-ask.md`

## .rework
clean. B is a file rename and a test command choice; the dream's deployed case is one more `when` in an extant acceptance file.

## .confidence — 80%, why not higher
the standards list reads the grain as a floor, and a reviewer may want an `.integration.test.ts` file now, with the unit file kept for the pure cases.

## .where
`src/domain.operations/askLambdaEndpoint/cache/asCachedExecutor.test.ts`, `asCacheWithoutSet.test.ts`, `isCacheWithoutSet.test.ts`; dream `.dream/v2026_12_10.cache.accept-a-read-only-cache-on-a-deployed-ask.md`

## .verdict
open
