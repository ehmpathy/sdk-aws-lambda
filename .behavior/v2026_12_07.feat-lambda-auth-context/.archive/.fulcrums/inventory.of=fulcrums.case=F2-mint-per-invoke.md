# F2 — `askLambdaEndpoint` mints one token per invoke from a signer in context

## .the fork
- (a) the caller mints a token and passes it: `context.auth = { token }`
- (b) the caller passes claims and a signer; the sdk mints per invoke: `context.auth = { claims, signer }`

## .taken — (b)
- the sdk then binds each token to its target (`aud`, F3) and to a short life; the caller cannot forget either
- one call per invoke; the caller never handles token lifetimes or caches a stale one

## .rework — clean
- (a) is a narrower signature; a later `auth: { token }` arm can sit beside (b) with no break

## .confidence — 75%
- (b) puts a private key in the request path of every caller that signs. only the gateway signs in v1, so the exposure is one service
- a KMS signer (no key in memory) needs an async `sign` seam; the signer type should admit one later

## .where
- `1.vision.yield.md` — the contract, caller side

## .verdict
- open
