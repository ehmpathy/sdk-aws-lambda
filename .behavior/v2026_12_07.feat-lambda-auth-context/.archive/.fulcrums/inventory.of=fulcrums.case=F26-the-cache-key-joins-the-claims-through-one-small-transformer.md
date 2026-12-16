# F26 — the response cache key joins the signed claims through one small transformer

## .the fork
- (a) `getAskLambdaCacheKeyEvent` joins `{ event, authClaims }` into the event slot of the extant cache key
- (b) pass the claims to `getAskLambdaCacheKey` as a separate input, and hash only them, so a claim value never reaches the readable part of the key

## .the read that raised it
- the l3 `enroll-impl-arch-defects` lane, defect 6: a cast in the key transformer, a collision with a raw event of the same shape, and claim values in a readable key

## .taken — (a), with a named cost
- two callers on one event get two keys, which is the trait that matters, and `getAskLambdaCacheKeyEvent.test.ts` pins it
- the readable part of the key already carries the raw event JSON, so the claims add no new class of exposure to that key space
- (b) reaches into the extant cache key contract, a change to a shipped interface that this tree has no wish for; the wish bounds the change to the auth context
- a raw event of the shape `{ event, authClaims }` on one slug is a body no caller of a signed endpoint sends, since its schema refuses the extra keys

## .rework — dirty after release
- a key format change evicts every extant cached response at once, so it is a release note and a choice

## .confidence — 65%
- low part: a claim value in a cache key is a pii-egress smell the extant key already has for the event

## .where
- `askLambdaEndpoint/cache/getAskLambdaCacheKeyEvent.ts`

## .verdict
- open
