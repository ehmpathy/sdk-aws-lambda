# F31 — the verify orchestrator and the trust reader are proven through the endpoint

## .the fork
- (a) `getLambdaAuthClaimsVerified`, `genLambdaAuthTrustReader`, `logLambdaAuthRefusal`, and `getOnePrivateKeyOfSigner` are each proven by the endpoint-grain suites that drive them, with named cases
- (b) each gets its own test file

## .the read that raised it
- the l1 lane `ergo-contract-snapshots` (i001 nitpick 1)

## .taken — (a)
- each operation has a case in a suite that names it: the eight ordered checks in `forAsk.auth.refusals.test.ts` (one case per reason, each with a snapshot), the cache hit, the failed read never cached, and the rotation in `forAsk.auth.test.ts` `[case4]` and `[case5]`, the warn line in `genLambdaAuthVerifyMiddleware.test.ts`, and the key getter that rejects in `asLambdaAuthToken.test.ts`
- a file per operation would restate those cases through a harness that rebuilds the endpoint, since each operation takes the endpoint's own trust entries and schemas as input; the endpoint-grain case is the sharper proof, because it also proves the order of the checks
- a regression still lands on the exact case: each test names the reason or the edge it proves

## .rework — clean
- (b) adds files, and moves no code

## .confidence — 65%
- low part: the transitive proof is real but a dedicated file localizes a failure sooner

## .where
- `lambdaAuth/getLambdaAuthClaimsVerified.ts`; `genLambdaAuthTrustReader.ts`; `logLambdaAuthRefusal.ts`; `getOnePrivateKeyOfSigner.ts`

## .verdict
- open
