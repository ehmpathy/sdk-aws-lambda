# F12 — `trust` is a list of `{ issuer, kid, key }`; a prep deployment also trusts the endpoint's own acceptance suite

## .the fork
- (a) one trusted issuer per endpoint; the acceptance suite signs as the gateway, with a prep-only key under a second `kid`
- (b) `trust` is a list of `{ issuer, kid, key }`; the suite signs as its own issuer, which only a prep deployment lists
- (c) the acceptance suite stops to invoke the deployed lambdas and goes through the gateway

## .the read that raised it
- a001 grades "svc-gateway is svc-jobs' one caller" as `belief`
- svc-jobs' acceptance suite runs its real handler modules with no gateway in the path: `runLambdaEndpoint.onSerialized` at `cloud` invokes the deployed lambda, at `local` loads the same module (`blackbox/lambdas/*.acceptance.test.ts`, 20 files; `getJobAccess.acceptance.test.ts:11-20`). either way the handler verifies against its deployed trust list, so a throwaway test pair cannot serve it
- under F4, each such call is refused `absent` once the handler declares `auth`

## .taken — (b)
- the suite is a real, distinct caller; under (a) a log or a claim reads `iss: svc-gateway` for a call the gateway never made, and a holder of the prep test key can speak as the gateway
- under (b), the `iss` names the true signer, and prod lists the gateway alone, so a test key reaches no prod endpoint
- (c) turns the svc-jobs suite into a gateway test; it loses the direct contract check it exists for

## .one list, not two
- c20 (key rotation) and this fulcrum (a second issuer) each need "trust more than one key". a list of keys by `kid` inside one issuer, plus a list of issuers, would be two shapes for one need
- so `trust` is one flat list of `{ issuer, kid, key }`, and the verify picks the entry by the token's `(iss, kid)`. a rotation adds an entry; a second issuer adds an entry. a token whose `(iss, kid)` matches no entry is `forged` (c9)
- `kid` is required on each entry: the mint already sets it (§ the outputs §1), and a required field keeps the lookup one exact match, with no fallback to "the only key"

## .rework — clean
- before release, `trust` is one shape to choose; a single `{ issuer, kid, key }` is a list of one

## .confidence — 75%
- the endpoint must pick its trust list per access, which is config the sdk cannot check; a prep list leaked into prod widens trust. the readme and a test of the prod config are owed by the adoption tree

## .where
- `1.vision.yield.md` — assumptions, corrected by a read; open questions

## .verdict
- open
