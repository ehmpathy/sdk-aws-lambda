# F4 — the acceptance prepare lets `useKeyrack` decide the keyrack mode

## .the fork

the practice template's `jest.acceptance.prepare.ts:48` calls `useKeyrack({ env: access, mode: 'strict' })`. that contradicts the practice's own fulcrum F10 (issues 611/612): strict only when the repo declares `awsAccountId`. hardcoded strict demands every role key the racks declare for `test`, which no suite reads.

| option | verdict |
|---|---|
| A. `useKeyrack({ env: access })`, the same local fix iso-time carries (its fulcrum F2) | **taken** |
| B. leave strict, a human fills each role key | refused: it gates a suite on keys no test reads, and the next role that adds a key re-breaks it |

## .why A

one rule across repos: the mode is `useKeyrack`'s call, from `awsAccountId`. a peer repo already carries the identical fix, so the two stay in step until the practice ships it.

## .rework — clean

restore `mode: 'strict'` on one line, once the practice decides otherwise.

## .confidence — 90%

the practice's own F10 declares the intent; only the template line disagrees with it. the residual 10%: the practice may intend acceptance strict on purpose (a cloud run against prep), in which case it owes an explicit key list rather than the whole rack.

## .where

`jest.acceptance.prepare.ts:46-48`. upstream: iso-time's reseed dream covers the template line; `dreams/v2026_12_02.reseed.strict-keyrack-under-aws-auth-refuses-on-role-keys-no-test-reads.md` covers the scope.

## .verdict

awaits the human's review.
