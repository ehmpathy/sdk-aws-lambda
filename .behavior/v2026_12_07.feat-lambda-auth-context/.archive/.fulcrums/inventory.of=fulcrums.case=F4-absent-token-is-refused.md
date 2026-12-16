# F4 — an auth-declared endpoint refuses an absent token; anonymous rides as signed claims

## .the fork
- (a) an absent token reads as anonymous
- (b) an absent token is refused; the gateway signs `{ as: 'anonymous' }` for an anonymous caller

## .taken — (b)
- under (a), any principal that can invoke the lambda can still claim anonymous access, and the endpoint cannot tell a gateway call from a stray one
- under (b), every call the endpoint serves carries the gateway's signature: the "only the gateway names the caller" half of a001 converts with no gap left by omission

## .rework — clean
- an `auth.absent: 'refuse' | 'anonymous'` option could relax it per endpoint later

## .confidence — 85%
- an ancient caller (flat payload, no wrapper) can carry no token, so it is refused at an auth-declared endpoint
- "the gateway is svc-lessons' one caller" is graded `belief` in a001, and is false: svc-lessons' own acceptance suite invokes the deployed lambdas (`blackbox/lambdas/*.acceptance.test.ts`). that suite still passes only if it signs as a trusted issuer (F12)

## .where
- `1.vision.experience.case=4.a-caller-with-no-token.md`

## .verdict
- [answered] by logic, itemized for the commander's review: the wish refuses a forged token, and if omission were accepted, a caller could skip the token entirely to get the same result
