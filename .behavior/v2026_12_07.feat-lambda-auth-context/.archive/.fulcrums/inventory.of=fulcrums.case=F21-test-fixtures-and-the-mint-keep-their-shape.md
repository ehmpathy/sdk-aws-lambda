# F21 — test fixtures keep one positional argument; the mint keeps the `as*` prefix

## .the fork
- (a) `genAuthed(trust)`, `mint(claims)`, `contextOf(claims)` stay positional; `asLambdaAuthToken` keeps `as*`
- (b) wrap each fixture's argument in `input`; rename the mint to a `gen*` verb

## .the read that raised it
- `r4 nitpick.1` (named-args) and `r4 nitpick.3` (get-set-gen verbs), approved lane

## .taken — (a)
- the three fixtures sit inside one test file each, with one argument and no second field to add; a named wrapper adds a call-site word and no clarity
- the mint is a transformer of a claims object to a signed string; its private-key read is one await inside it, as `asCarriedPayload` reads its trail. no sanctioned verb names a non-idempotent sign: `gen` is findsert and `set` is a write. a `gen*` would claim a find-or-create the mint never does

## .rework — clean
- a rename and a wrapper; both mechanical

## .confidence — 60%
- low part: the verb rule names `as*` as pure shape work, and the mint is not pure

## .where
- test fixtures in three files; `lambdaAuth/asLambdaAuthToken.ts`

## .verdict
- open
