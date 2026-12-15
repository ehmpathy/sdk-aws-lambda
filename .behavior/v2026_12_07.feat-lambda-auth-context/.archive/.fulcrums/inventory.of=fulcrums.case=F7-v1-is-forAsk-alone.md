# F7 — v1 covers the `forAsk` family alone

## .the fork
- (a) every family carries auth in v1
- (b) `forAsk` alone; `forApiGateway` and `forSqs` declare no `auth` option

## .taken — (b)
- the wish is "through a lambda invoke"; svc-lessons' public lambdas are `forAsk` endpoints the gateway invokes directly
- `forApiGateway` callers are browsers with their own session jwt; that is a different trust story
- `forSqs` has no reply and no caller-written bag yet (`domain.terms/trail.md`: the sqs lift is unbuilt)

## .rework — clean
- a later family adds the same option on its own carrier (a header for `forApiGateway`)

## .confidence — 85%
- the option is absent from the other two families' input types, so a misuse fails to compile rather than runs unverified

## .where
- `1.vision.experience.case=_.md` — the family axis

## .verdict
- open
