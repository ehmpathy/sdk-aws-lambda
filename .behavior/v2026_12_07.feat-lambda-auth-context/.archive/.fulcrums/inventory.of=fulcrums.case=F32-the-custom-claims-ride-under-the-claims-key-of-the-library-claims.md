# F32 — the custom claims ride under a `caller` key of the jwt body

## .the fork
- (a) keep the sdk claims under a `claims` key, inside the jwt body the library calls `claims`
- (b) rename the inner key to `caller`

## .the read that raised it
- the l1 lane `repo-rules` (i002 nitpick 1, then i003 blocker 2)

## .taken — (b)
- the auth feature is new in this tree, so no verifier has read the slot yet, and the rename costs one line on the mint and one on the read
- the jwt spec defines no `claims` claim, so the slot name is the sdk's own choice; `caller` names who the claims describe
- it departs from the approved vision's wire sketch, which drew the slot as `claims`; the commander may restore it, at the same one-line cost before release

## .rework — clean
- before release, a rename is two lines and a snapshot refresh; after release it breaks every deployed verifier

## .confidence — 70%
- low part: the vision named the slot, and a verifier written from the vision would read `claims`

## .where
- `lambdaAuth/asLambdaAuthToken.ts`; `getLambdaAuthClaimsVerified.ts`

## .verdict
- open
