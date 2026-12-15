# F8 — the contradiction check is an endpoint-declared `covers({ payload, claims })`

## .the fork
- (a) a declarative lookup: body path → claims path, compared for equality
- (b) a function the endpoint declares: `covers({ payload, claims }) => boolean`
- (c) no check: the handler reads `context.auth` and ignores the body's caller

## .taken — (b)
- svc-lessons' callers are a union (`surferUuid` · `instructorUuid` · anonymous); a path lookup cannot say "the body names a surfer, so the claims must name the same surfer"
- (c) is the end goal, but svc-lessons' body still carries `for` while the gateway upgrades; the check bridges the two

## .required, not optional
- `covers` is required whenever `auth` is declared. an endpoint whose body names no caller writes `covers: () => true`: one explicit line a reviewer can see, rather than a silent default

## .rework — clean
- (a) can be offered later as a helper that returns a (b) function

## .confidence — 75%
- a function is code the sdk cannot inspect. an endpoint that returns `true` always disables the check silently. the vision names `context.auth` as the one source a handler should read

## .where
- `1.vision.experience.case=3.a-body-contradicts-the-claims.md`

## .verdict
- open
