# F5 — one documented cast stays in `asCacheWithoutSet`

## .the fork
the approved vision says the typed rebuild makes "the two undocumented casts there drop". the first implementation tried that, and `tsc` rejected it (`TS2322` at `asCacheWithoutSet.ts(20,81)`): `SimpleCache<T>` is a union of a sync and an async shape, so a rebuilt `get` types as a union of both returns, and a plain object of that shape is not one `SimpleCache`. options:

- **A. one documented cast** — `as SimpleCache<T>` with a why-types-lack, correct-type, and removal comment block. the cast is the smallest form `tsc` accepts
- **B. two overloads** — one signature per shape, so the body needs no cast on the callers' side. adds a public overload pair, which changes the exported contract (F1 rules the contract fixed)
- **C. narrow the union upstream** — a with-simple-cache change; a reseed dream, with the cast kept until it lands

## .taken
A.
- `rule.forbid.as-cast` allows a documented cast at a boundary, with a removal path
- B changes the public signature, which F1 ruled out for zero caller gain
- C is the cure at the cause, and it stays the removal path the comment names

## .rework
clean. if the wisher wants the vision's letter, B is one file and a signature change that the public-name test already pins; C removes the cast on an upstream release.

## .confidence — 85%, why not higher
the vision's text promised the casts "drop", and one stays. a reviewer who reads the vision as a hard rule on the count of casts may want B.

## .where
`src/domain.operations/askLambdaEndpoint/cache/asCacheWithoutSet.ts` (the cast and its comment block)

## .verdict
open
