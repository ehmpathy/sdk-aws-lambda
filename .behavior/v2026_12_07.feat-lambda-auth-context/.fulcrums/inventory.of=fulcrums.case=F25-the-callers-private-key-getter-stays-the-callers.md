# F25 — the caller's private key getter stays the caller's, and the mint runs once per invoke

## .the fork
- (a) the sdk reads the caller's `privateKey` getter on each mint; the caller caches a secret-manager read inside its getter
- (b) the sdk caches and parses the private key once per container, shared with the endpoint-side reader, and builds the payload inside the cache executor so a hit never mints

## .the read that raised it
- the l3 `enroll-impl-arch-defects` lane, defect 5, and a peer nitpick: the private key read is a weaker copy of the trust key read, and a cache hit still mints

## .taken — (a)
- a signer is a value the caller builds per context; one caller may set a fresh signer per call, so a cache keyed on the signer object caches no read, and a cache keyed on `(issuer, kid)` would serve a rotated private key past its life
- the trust key is the endpoint's own declaration and has a stable `(issuer, kid)` identity; the private key has no such identity at the sdk's edge
- the readme now says which getter is cached (the endpoint's) and which is not (the caller's), so no reader expects a cache the sdk does not have
- the mint before the cache lookup costs one sign per invoke; the executor takes a built payload, and a lazy payload reaches into the invoke path for one sign

## .rework — clean
- add a cache to `getOnePrivateKeyOfSigner` keyed on `(issuer, kid)` and a parse proof; move the mint behind the cache executor

## .confidence — 70%
- low part: a gateway that reads its signer from a secret manager pays one read per invoke until it caches inside its getter

## .where
- `lambdaAuth/getOnePrivateKeyOfSigner.ts`; `askLambdaEndpoint.viaInvoke.ts`; `readme.md` key note

## .verdict
- open
