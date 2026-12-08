# F34 — the acceptance snapshots keep the sdk error layout, and the clock cells stay at unit grain

## .the fork
- (a) the acceptance suites snapshot each refusal as the sdk emits it today, and the cells that need a clock stay at unit grain
- (b) reshape the refusal (one copy of the details, one class name, uniform detail keys) before the snapshots pin it, and drive expired, early, and audience through the wire

## .the read that raised it
- the l3 lanes `enroll-verif-snapshot-coverage` and `enroll-verif-snapshot-blemishes` (i004)

## .taken — (a)
- the message layout, the repeat of the details in the message, and the two class names (`ConstraintError` on the wire, `LambdaAuthRefusedError` in the header) come from `helpful-errors` and the endpoint refusal envelope, which every contemp error shares; a reshape for auth alone would split one error family into two layouts
- the detail keys differ because each reason names what its fixer needs: `absent` lists the issuers a caller may sign as, `forged` names the key, `contradicted` names no key since the key verified
- expired, early, and audience need a clock seam that the ask path does not have, and F29 records that, with a caught dream; malformed and the caller-side key faults have unit cases with a snapshot where the error is the contract

## .rework — clean
- (b) is a rename of error fields and a reshape of one error class, and the snapshots follow

## .confidence — 65%
- low part: a reshaped refusal reads shorter in the snapshot, and a gateway engineer would meet fewer repeats

## .where
- `domain.objects/LambdaAuthRefusedError.ts`; `blackbox/local.auth.acceptance.test.ts`; `blackbox/local.auth.ask.acceptance.test.ts`

## .verdict
- open
