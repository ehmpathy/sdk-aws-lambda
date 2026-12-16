# F24 — the raw invoke a handler reads is cut of its live token

## .the fork
- (a) `_.raw` is the invoke as it arrived, byte for byte, token included
- (b) `_.raw` is the invoke as it arrived, minus the `auth` key of a signed frame

## .the read that raised it
- the l3 `enroll-impl-arch-defects` lane: a handler that logs its event writes a credential that replays against this function for its 60s life

## .taken — (b)
- the verify step reads the token from the context, so `_.raw` serves no part of the verify
- `_.raw` is the one place a handler reads the wire frame; a bearer token there is a leak the author never chose
- only a frame is cut: a flat body with an `auth` key of its own is the caller's data and stays whole
- this amends the promise that `_.raw` has what arrived, by one field, on purpose; `asEventOnwireRedacted` names it and tests it
- the audience bound limits a leaked token to one function for 60s, so the cut is a defense in depth and not the only one

## .rework — clean
- the redaction is one transformer called by one middleware; a revert of those two restores the earlier `_.raw`

## .confidence — 85%
- low part: a consumer that reads `_.raw.auth` to forward a token has no path left; the vision names no such reader

## .where
- `lambdaEndpointWire/frame/asEventOnwireRedacted.ts`; `genAskEventOnwireCaptureMiddleware.ts`; `genLambdaEndpoint.forAsk.auth.test.ts` `[case10]`

## .verdict
- open
