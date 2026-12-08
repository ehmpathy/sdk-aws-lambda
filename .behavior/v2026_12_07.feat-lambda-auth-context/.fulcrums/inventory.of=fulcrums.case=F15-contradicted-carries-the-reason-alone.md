# F15 — the `contradicted` refusal carries `reason` alone

## .the fork
- (a) `reason` alone, since `covers` answers a boolean
- (b) the vision's sample fields `issuer`, `bodyNames`, `authNames`, which needs `covers` to return what it found, and the verify step to hand the issuer on

## .the read that raised it
- `1.vision.yield.md` § the outputs §2 draws `contradicted` with `issuer`, `bodyNames: "customer"`, `authNames: "customer"`
- F8 fixes `covers({ payload, claims })` as a predicate. the sdk cannot know what kind of caller the body named, so it cannot fill `bodyNames` or `authNames`
- `issuer` is a fact the verify step knows and the covers step does not: the handler context carries `{ claims }` alone

## .taken — (a)
- the refusal names the reason, with a hint that says what to align (body and claims from one lookup)
- the warn line carries the reason too, so a refusal is still one grep from its trail by `exid`
- a richer `covers` (a verdict with the names it compared) would widen the contract F8 settled, and the handler's `context.auth` would grow a key no done-item asks for

## .rework — clean
- more fields on a refusal's metadata is additive; no caller reads them yet

## .confidence — 75%
- low part: an on-call engineer reads `issuer` on every other refusal and not on this one

## .where
- `genLambdaAuthCoversMiddleware.ts`; the `contradicted` cases of `genLambdaEndpoint.forAsk.auth.test.ts`

## .verdict
- open
