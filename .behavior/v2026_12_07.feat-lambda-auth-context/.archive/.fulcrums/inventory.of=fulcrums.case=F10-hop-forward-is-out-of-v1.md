# F10 — a hop forward is out of v1

## .the fork
- (a) an endpoint forwards the verified token on its own invokes (svc-lessons → svc-rentals, on the surfer's behalf)
- (b) v1 carries auth one hop: gateway → endpoint

## .taken — (b)
- F3 binds a token to its target function, so a forwarded token fails at the next hop by design
- a hop forward needs either a re-mint (each service keeps a signer) or a token with a chain of audiences; each is its own design

## .rework — clean
- additive: a forward option on `askLambdaEndpoint` later

## .confidence — 70%
- no svc-lessons call in the consumer pr forwards the caller yet; if one appears before the follow-up, it carries the caller as data, as today

## .where
- `1.vision.yield.md` — open questions

## .verdict
- [answered] for v1, by logic, itemized for the commander's review: a forward means svc-lessons mints its own token, which makes svc-lessons a signer, a new trust grant no done-item here asks for. the later design is a separate tree's
