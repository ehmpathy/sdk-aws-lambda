# F9 — the local acceptance tier injects an sdk, and the real lambda is the integration tier

## .the fork
`blackbox/local.askCache.acceptance.test.ts` calls the public entry with an injected `context.aws.lambda.sdk` that counts sends and answers a fixed payload. a peer reviewer (the test-scope-purity lane) reads this as a mock in an acceptance test, which `rule.forbid.acceptance.mocks` forbids, and asks for the real lambda or a reclass to unit.

options:
- **A. keep the injected sdk in the local acceptance tier** — the send count is the one fact the cache road is about (a hit makes zero sends), and a real lambda cannot report it
- **B. drive every case through the real lambda** — the send count is then unobservable from the caller, and a read-only miss would be unprovable at the grain that failed in 0.8.2
- **C. reclass the file to a unit test** — the file loses the public entry (`../src/index`), which is the surface the 0.8.2 regression escaped through

## .taken
A. the extant acceptance tests inject a fake sdk the same way: `local.codegen*` and `local.introspection` (`rhx grepsafe --pattern 'sdk: ' --path blackbox --glob '*.acceptance.test.ts'` returned 25 lines). an injected dependency is no module mock: no part of the module graph is replaced, and the code under test is the real code. the real lambda is covered where the rule puts it, in `askLambdaEndpoint.integration.test.ts` `[case3]`, which asks the real `svc-prep-getEventEcho` through a read-only cache.

## .rework
clean. B is a rewrite of eight tests against a real lambda that cannot count sends; C is a rename of one file.

## .confidence — 78%, why not higher
the rule's text names a mock; a reader of the rule alone sees the fake. the precedent in this repo and the integration case are the reasons for A, and no repo rule says an injected sdk is a mock.

## .where
`blackbox/local.askCache.acceptance.test.ts`; `askLambdaEndpoint.integration.test.ts` `[case3]`

## .verdict
open
