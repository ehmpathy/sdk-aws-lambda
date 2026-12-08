# F29 — the clock cells and the real-module join prove below the blackbox grain

## .the fork
- (a) the expired, early, audience, skew, and retry cells, and a real handler module that verifies, loaded by `onSerialized`, are proven at the unit and integration grain, with a dream each for the acceptance port
- (b) each cell gets an acceptance test now: a blackbox clock seam, and a built bundle a temp handler can import

## .the read that raised it
- the l1 lanes `ergo-acceptance-journey-coverage` (i001 blocker 1) and `behavior-experience-coverage` (i001 blocker 6)

## .taken — (a)
- a blackbox test reaches the sdk through its public exports, and the ask path has no clock seam: `getOneAuthOfFrame` mints from the real clock, and the endpoint reads its own. the port needs a seam on the public surface, which widens the contract for a test
- a real handler module loaded by path needs the sdk built into a bundle the temp repo can import. the deployed acceptance suites (F20) own that bundle, so the join and the cloud audience ride one run
- the verify is one function. each cell it decides is proven where a clock seam exists (`getLambdaAuthTimeVerdict.test.ts`, `forAsk.auth.refusals.test.ts`), and `onReferenced` drives the same handler in the acceptance suite for the cells that need no clock
- the dreams `v2026_12_08.auth-acceptance-via-ask-with-fake-timers` and `v2026_12_08.feat.cloud-audience-acceptance` are caught, with symlinks in `dreams/`

## .rework — clean
- (b) adds a seam and a bundle fixture; no shipped caller depends on their absence

## .confidence — 60%
- low part: a reviewer may read an acceptance deferral as a deferral however it is argued

## .where
- `blackbox/local.auth.acceptance.test.ts`; `runLambdaEndpoint.onSerialized.auth.integration.test.ts`; `5.3.verification.yield.md`

## .verdict
- open
