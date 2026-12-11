# F17 — `now` is an optional time seam on the mint and the verify

## .the fork
- (a) `now?: IsoTimeStamp`, default `now()` inside
- (b) `now: IsoTimeStamp | null`, supplied by every caller

## .the read that raised it
- `r6 nitpick.3` (arch-hazards-maintenance): `rule.forbid.undefined-inputs` asks null on internal inputs

## .taken — (a)
- `now` is a test seam, and production callers have no value to give; a required null at each production call site is ceremony with no choice behind it
- a forgotten `now` is benign, since the default is the real clock
- the rule's own failure, a forgotten important input, does not apply: `now` carries no domain choice

## .rework — clean
- add `| null`, and pass null at the production sites; two operations, a handful of call sites

## .confidence — 65%
- low part: the rule has no exemption for seams, and a reviewer may read that as intent

## .where
- `lambdaAuth/asLambdaAuthToken.ts`, `lambdaAuth/getLambdaAuthClaimsVerified.ts`

## .verdict
- open
