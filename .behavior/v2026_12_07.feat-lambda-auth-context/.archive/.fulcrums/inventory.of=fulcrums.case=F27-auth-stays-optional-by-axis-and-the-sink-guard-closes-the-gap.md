# F27 — `auth` stays optional on the declaration, and a sink guard closes the type gap at runtime

## .the fork
- (a) `auth?` stays optional, and `invoke` refuses at runtime when `auth` is declared but no verified caller arrived
- (b) tie `auth` to `TClaims` in the type, required when `TClaims` is not `never` and forbidden when it is

## .the read that raised it
- the l3 `enroll-impl-arch-defects` lane, i004 defects 1 and 3: a handler that types its context as `{ auth: { claims } }` may infer `TClaims` with no `auth` declared, and a chain edit may drop the verify step

## .update
- a later peer confirmed the type gap with a scratch endpoint. repaired: `invoke` takes `NoInfer<TClaims>`, so the claims type comes from `auth` alone, and `[case11]` clamps a handler that reads `context.auth` on an endpoint with no `auth`

## .taken — (a)
- the endpoint's `forAsk` options are optional by axis, as `logTranslate` is, so a pre-auth endpoint compiles unchanged; a conditional required key reaches into the inference of every extant call site
- `logic` now throws a `MalfunctionError` when `input.auth` is declared and the context has no verified auth, so the one place every path passes is the guard
- the reviewer marked the type point unverified, and no compile of the suspected shape was run

## .rework — clean
- a conditional on the input type, plus a `@ts-expect-error` clamp for each wrong pair

## .confidence — 65%
- low part: the type gap is unmeasured, and a consumer who hits it meets a runtime malfunction, not a compile error

## .where
- `genLambdaEndpoint.forAsk.ts`, the `auth` option and `logic`

## .verdict
- open
