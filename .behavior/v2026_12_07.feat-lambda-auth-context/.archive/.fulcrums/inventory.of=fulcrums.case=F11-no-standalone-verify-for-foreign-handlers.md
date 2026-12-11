# F11 — v1 offers the verify as a `forAsk` option only, not a standalone step

## .the fork
- (a) `auth` is an option on `genLambdaEndpoint.forAsk` alone
- (b) also export a standalone verify (`getLambdaAuthClaims({ event, trust })`) any handler can call

## .the read that raised it
- svc-jobs' public handlers do not use this sdk's endpoint builder: `getJob` runs on `simple-lambda-handlers.createStandardHandler` with a Joi schema (`ahbode/svc-jobs` branch `beav/feat-tentative-posts-and-sends`, `src/contract/handlers/public/getJob.ts:2, :46`)
- so its adoption tree moves each public handler onto `genLambdaEndpoint.forAsk` first, or calls a standalone verify

## .taken — (a)
- a standalone verify leaves the order of checks to each caller; a handler can call it after it has already read the body, or not at all, and no type catches that
- under (a), the middleware order puts verify before validation for every endpoint, so `invoke` is unreachable unverified (c17 in `1.vision.experience.case=_.md`)
- svc-jobs' handlers already pass a `for` the gateway builds, so a move to `forAsk` (zod for Joi) is the adoption tree's work either way

## .rework — clean
- additive: (b) can be exported later beside (a), with no change to (a)

## .confidence — 70%
- the adoption cost lands on svc-jobs: a001 covers every public lambda, and `serverless.yml` on main lists 24 (`:100-145`). each moves off `simple-lambda-handlers` before it can declare `auth`. the adoption tree may move the customer-scoped ones first (`getJob`, `genJob`, `recJobLead`, `updateJob`), but a001 converts only once all have moved

## .where
- `1.vision.yield.md` — assumptions; what is awkward

## .verdict
- open
