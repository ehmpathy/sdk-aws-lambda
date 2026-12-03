# F5 — under aws auth, strict covers `AWS_PROFILE` alone

## .the fork

this repo declares `awsAccountId` (F2), so per the practice's F10 its strict mode is correct: an absent aws credential must fail loud. but the template's `useKeyrack.ts` applied strict to the WHOLE rack, so integration still refused on `ehmpathy.test.OPENROUTER_API_KEY`, a reviewer key no test reads. F4 alone does not fix that here; it fixes it only for a repo with no `awsAccountId`.

| option | verdict |
|---|---|
| A. source the rack lenient, then `keyrack.source({ key: 'AWS_PROFILE', mode: 'strict' })` under aws auth | **taken** |
| B. drop F2, so the repo runs lenient everywhere | refused: loses the ec2 metadata bar and the cred splice both env clamps assert, which reopens the wrong-account hazard |
| C. a human fills every role key for `test` | refused: the earlier ask, withdrawn; it gates suites on keys they never read |

## .why A

it keeps F10's intent exactly (the aws key is strict) and drops only the over-reach. `keyrack.source` already takes a `key`, so no new mechanism is needed. the `is-optional-if-has: AWS_ACCESS_KEY_ID` waiver on `AWS_PROFILE` still applies.

## .rework — clean

`src/.test/useKeyrack.ts`, one call split into two, plus one optional field on the injected `source` type. a template-owned file, so the next upgrade may overwrite it; the upstream dream carries the fix to the practice.

## .confidence — 80%, and why not higher

- a template file edited locally drifts until the practice adopts it
- if a future aws key besides `AWS_PROFILE` is required, it needs its own strict line

## .verdict

awaits the human's review.
