# F13 — a refusal's wire class stays `ConstraintError`; the reason rides in `details.reason`

## .the fork
- (a) `genConstraintErrorMiddleware` writes the error's own class name, so the wire says `LambdaAuthRefusedError`, as the vision's § the outputs §4 sketched
- (b) the wire keeps the class `ConstraintError` it names for every endpoint's caller fault; `details.reason` carries the reason

## .the read that raised it
- the first run of the case-2 test read `class: 'ConstraintError'` where the vision drew `LambdaAuthRefusedError`. `genConstraintErrorMiddleware.ts:67` hard-codes `errorClass: 'ConstraintError'`
- the rendered `message` already begins `✋ LambdaAuthRefusedError: auth token refused: <reason>`, so the class name and the reason both reach the caller in text

## .taken — (b)
- (a) changes the wire body for every `ConstraintError` subclass an endpoint throws (`LambdaCredentialsAbsentError`, any consumer subclass), so a caller that matches on `class: 'ConstraintError'` today would break. that is a wire-contract change this tree was not asked for
- under (b) a caller branches on `details.reason`, which is structured and stable; the class name is for a human

## .rework — clean
- a later tree may let a subclass name itself on the wire, with a release note. no consumer depends on `LambdaAuthRefusedError` as a wire `class` yet

## .confidence — 80%
- the gateway's adoption tree may want the class on the wire to catch it by name

## .where
- `genLambdaEndpoint.forAsk.auth.test.ts` `[case2][t0]`: asserts `class` is `ConstraintError`, the message names `LambdaAuthRefusedError`, `details.reason` is `forged`

## .verdict
- open
