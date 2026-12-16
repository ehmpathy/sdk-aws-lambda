# F1 — the gateway signs a fresh context; the session jwt is not forwarded alone

## .the fork
- (a) forward the user's own session jwt; each endpoint verifies it against the session issuer
- (b) the gateway signs a fresh context with its own key; each endpoint verifies the gateway's signature

## .taken — (b)
- the endpoint needs "as what" (`surferUuid`, `instructorUuid`, anonymous), not only "who"
- the session jwt carries `sub` alone (`a session sdk` `src/domain/objects/SessionTokenClaims.ts`)
- the gateway derives "as what" by a lookup (which instructor or surfer the session acts as), so only the gateway can sign it
- (a) also has no anonymous case: no token exists for an anonymous caller

## .rework — clean
- the sdk carries an opaque signed token and an endpoint-declared claims schema; the claims and the signer swap with no contract change

## .confidence — 90%
- a hybrid (session jwt + gateway assertion) would let an endpoint trust session for "who" and the gateway only for "as what". more parts, more keys; not owed for v1

## .where
- `1.vision.yield.md` — the mental picture; the pushback footnote

## .verdict
- open
