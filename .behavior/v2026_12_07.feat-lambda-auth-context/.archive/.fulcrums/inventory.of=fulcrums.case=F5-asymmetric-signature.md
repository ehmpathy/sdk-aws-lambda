# F5 — an asymmetric signature: the endpoint keeps only a public key

## .the fork
- (a) a shared secret (hmac): signer and verifier keep one key
- (b) a key pair: the gateway keeps the private key; each endpoint keeps the public key

## .taken — (b)
- under (a), every verifier can also mint. one compromised endpoint forges any caller at every other endpoint
- under (b), a verifier's key is public by nature; only the gateway can mint

## .rework — clean
- the algorithm is one constant in mint and verify

## .confidence — 90%
- the key supply is the open part: an endpoint reads config async (ssm), and a handler is built at module load. the trust option accepts a key or an async getter, resolved once on the first invoke

## .where
- `1.vision.yield.md` — the contract, endpoint side

## .verdict
- open
