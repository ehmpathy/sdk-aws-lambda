# F35 — the refusal envelope stays as shipped, and the glyph is flagged to the commander

## .the fork
- (a) leave `LambdaEndpointRefusedError`, the envelope a caller meets, as it ships today
- (b) change its base class or glyph so an auth refusal reads as a caller fault, and trim the tail about `refusal: { as: 'ConstraintError' }`

## .the read that raised it
- the l3 lane `enroll-verif-snapshot-blemishes` (i005 nitpick 2)

## .taken — (a)
- the envelope class is shipped and untouched by this diff; a base-class change reaches every endpoint refusal, auth or not, and the wish bounds this tree to the auth context
- the reviewer asks that it go to the wisher; the commander meets it here, with the snapshots that show the `💥` glyph on a caller fault

## .rework — dirty after release
- the envelope class is part of the published surface; a base-class change after release is a break for every consumer that matches on it

## .confidence — 60%
- low part: a caller fault under a malfunction glyph reads wrong to an on-call engineer, and the cure is one class

## .where
- `domain.objects/LambdaEndpointRefusedError.ts`; `blackbox/__snapshots__/local.auth.ask.acceptance.test.ts.snap`

## .verdict
- open
