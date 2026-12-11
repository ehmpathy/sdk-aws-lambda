# F14 — `runLambdaEndpoint.onReferenced` takes `auth` on its input, never as a second argument

## .the fork
- (a) a second argument `{ auth }`, as `case=5` sketched: `onReferenced({ handler, event }, { auth })`
- (b) `auth` is a plain field of the one input object

## .the read that raised it
- `src/index.test.ts:33` pins `onReferenced.length` at 1, with the reason "the arity is the guard": it bars a locus slot on that operation (`define.lambda-endpoint-run-boundary`). a second parameter turned that test red

## .taken — (b)
- the arity guard is a deliberate repo invariant, and `auth` is not a locus
- `onSerialized` already takes a caller context, so it reads `context.auth` and forwards it as the input field

## .rework — clean
- a rename of one call site shape; no consumer uses it yet

## .confidence — 85%

## .where
- `runLambdaEndpoint.onReferenced.ts` input docblock; `runLambdaEndpoint.onReferenced.auth.test.ts`

## .verdict
- open
