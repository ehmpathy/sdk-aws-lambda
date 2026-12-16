# F33 — thrown-error snapshots keep the three-field caller view

## .the fork
- (a) a thrown error is snapshotted as `{ class, headline, metadata }`, the view a caller meets
- (b) snapshot the whole error object minus volatile fields

## .the read that raised it
- the l1 lane `repo-rules` (i003 nitpick 1)

## .taken — (a)
- the refusal bodies a caller reads on the wire are snapshotted whole, through `asRefusalMasked`; the thrown-error cases cover the construction-time and operator-side errors, where class, headline, and metadata are the whole contract
- a whole error object carries `stack` and `cause`, which vary by run and by machine, so (b) needs a mask for each and adds noise to every diff

## .rework — clean
- (b) swaps one projection for another in five test files

## .confidence — 65%
- low part: a new top-level error field would not show in a diff

## .where
- `assertLambdaAuthFitsFrame.test.ts`; `assertLambdaAuthTrustDeclared.test.ts`; `asLambdaAuthToken.test.ts`; `genLambdaEndpoint.forAsk.auth.refusals.test.ts`; `blackbox/local.auth.acceptance.test.ts`

## .verdict
- open
