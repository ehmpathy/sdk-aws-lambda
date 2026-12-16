# F6 — the jwt library

## .the fork
- (a) `simple-jwt-auth` — the session vendor's own library, the one session tokens are verified by
- (b) `jose` — the general jws/jwt library
- (c) `node:crypto` sign/verify over a format this repo defines

## .taken — (a)
- it is the paved road in this ecosystem: `the session sdk` verifies through it (`a session sdk` `src/logic/auth/getAuthedClaimsFromHeaders.ts:1`)
- it refuses symmetric algorithms on mint and on verify (`simple-jwt-auth` `src/createSecureDistributedAuthToken.ts:20-24`; `src/getAuthedClaims.ts:16`)
- it exports each piece the vision needs (`src/index.ts`)
  - mint — `createSecureDistributedAuthToken({ headerClaims, claims, privateKey })`; demands `iss`, `aud`, `exp`
  - verify against a key the endpoint keeps — `getSignedClaims({ token, publicKey })`, no jwks fetch
  - expiry — `isExpiredToken`
  - test key pairs — `createSigningKeyPair`
- (c) invites the classic jwt defects; (b) adds a second jwt library to an ecosystem that has one

## .the gap
- `getAuthedClaims` checks issuer, audience, and time in one call, but fetches the key from a jwks url. its intent check (`verifyTokenIntent`) is not exported
- so the sdk verifies the signature with `getSignedClaims` against the trusted key, and checks `iss` and `aud` itself: two equality comparisons in one named transformer

## .rework — clean
- mint and verify are two leaf operations; the library sits behind them

## .confidence — 85%
- read: `getSignedClaims` does not pin the algorithm. it refuses a symmetric `alg`, then verifies with whatever asymmetric `alg` the token header names (`src/getSignedClaims.ts:23-26`; `src/verification/verifyTokenSignature.ts:17-20`)
- so the sdk asserts `alg === 'ES256'` before it calls, and fixes ES256 on mint and verify in v1. a trust entry carries no `alg`
- the one residual: a throw from inside `isSignatureVerified` needs a cause before it is cast. a malformed signature in the token is the caller's fault → `forged`; a trust key the crypto cannot parse is the endpoint's fault → `MalfunctionError` (`case=8`). the sdk parses each trust key once, at its first read, so a key defect surfaces there and every later throw is the token's. owed a test of each at execution

## .where
- `1.vision.yield.md` — groundwork; edge cases

## .verdict
- open
