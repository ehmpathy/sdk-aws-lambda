# F18 — the raw token rides the context until the verify step clears it

## .the fork
- (a) the trail middleware always writes `authToken` to the context; verify clears it, before it checks
- (b) the trail middleware writes `authToken` only when the endpoint declares `auth`

## .the read that raised it
- `r7 nitpick.1` (arch-hazards-behavior): an endpoint with no `auth` leaves a live bearer token on the context

## .taken — (a)
- the trail middleware is shared by every endpoint and knows no endpoint's `auth` declaration; (b) needs it to learn one, which couples two steps that now meet only through the context
- the token on a no-auth endpoint is one an upstream caller chose to send to that endpoint; it carries no more reach than the request body does, and it is bound to one function for 60s
- on the refusal path the verify step now clears the token before it checks, so no throw leaves it behind (`[t2]` of the verify test clamps this)

## .rework — clean
- thread the declaration into `genTrailMiddleware`; one parameter

## .confidence — 70%
- low part: a debug logger that serializes the context on a no-auth endpoint would emit a token that is dead in a minute

## .where
- `middleware/genTrailMiddleware.ts`, `genLambdaAuthVerifyMiddleware.ts`

## .verdict
- open
