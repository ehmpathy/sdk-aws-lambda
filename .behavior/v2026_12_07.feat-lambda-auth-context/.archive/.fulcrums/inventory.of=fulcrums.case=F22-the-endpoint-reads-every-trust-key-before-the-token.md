# F22 — the endpoint reads only the trust key a token names

## .the fork
- (a) read the whole trust list first; one unreadable entry fails every request, closed
- (b) match `(issuer, kid)` on the unverified header, then read only the matched entry's key

## .the read that raised it
- `r7 nitpick.2` (behavior hazards), approved lane; then the l3 `enroll-impl-behavior-intent` lane graded it important, against case c20, "rotates keys with no outage"

## .taken — (b)
- (a) read well under a single entry, and failed the vision's own rotation promise: a trust entry shipped ahead of its ssm key took every issuer down, healthy tokens included
- (b) scopes the failure to the token that needs the key; an unreadable key is still the endpoint's malfunction, and fails closed for that token
- a request with no token is now `absent`, never a malfunction, so a key defect surfaces on the first call that names the entry
- the key getter stays cached once per container; a failed read is never cached

## .rework — clean
- one reader method and one step in the verify order; no contract change

## .confidence — 80%
- low part: a defect in a key that no token has named stays quiet until a token names it; an operator confirms a new key with a first call

## .where
- `lambdaAuth/getLambdaAuthClaimsVerified.ts` steps 3 and 4; `lambdaAuth/genLambdaAuthTrustReader.ts` `getOneKey`

## .verdict
- open
