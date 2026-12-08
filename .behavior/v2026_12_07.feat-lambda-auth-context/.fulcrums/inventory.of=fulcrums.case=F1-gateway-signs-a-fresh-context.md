# F1 — the gateway signs a fresh context; the whodis jwt is not forwarded alone

## .the fork
- (a) forward the user's own whodis jwt; each endpoint verifies it against the whodis issuer
- (b) the gateway signs a fresh context with its own key; each endpoint verifies the gateway's signature

## .taken — (b)
- the endpoint needs "as what" (`customerUuid`, `providerUuid`, anonymous), not only "who"
- the whodis jwt carries `sub` alone (`whodisio/whodis-sdk` `src/domain/objects/WhodisAuthTokenClaims.ts`)
- the gateway derives "as what" by a lookup (`ahbode/svc-gateway` `adminUpsertProviderForUser`, crew memberships), so only the gateway can sign it
- (a) also has no anonymous case: no token exists for an anonymous caller

## .rework — clean
- the sdk carries an opaque signed token and an endpoint-declared claims schema; the claims and the signer swap with no contract change

## .confidence — 90%
- a hybrid (whodis jwt + gateway assertion) would let an endpoint trust whodis for "who" and the gateway only for "as what". more parts, more keys; not owed for v1

## .where
- `1.vision.yield.md` — the mental picture; the pushback footnote

## .verdict
- open
