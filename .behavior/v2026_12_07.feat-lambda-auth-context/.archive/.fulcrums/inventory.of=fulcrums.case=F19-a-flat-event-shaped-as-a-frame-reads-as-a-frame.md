# F19 — a flat event shaped `{ event, trail, auth: { token } }` reads as a frame

## .the fork
- (a) the detector accepts three keys when `auth` names a token string; such an event is a frame
- (b) a frame with `auth` is told from a flat event by another mark

## .the read that raised it
- `r7 nitpick.3` (arch-hazards-behavior): a flat event with exactly those three keys was flat before; it unwraps now

## .taken — (a)
- the two-key frame `{ event, trail }` has the same ambiguity since it shipped; the detector has always read the key set as the frame
- the three-key match needs a string at `auth.token`, which a flat business event does not carry by accident
- a second mark would change the wire of the released two-key frame, which F9 rules out

## .rework — dirty after release
- a new mark needs both ends to learn it; this is F9's rollout cost

## .confidence — 75%
- low part: no test pins the valid-token-shaped flat event

## .where
- `lambdaEndpointWire/frame/getIsWrappedPayload.ts`

## .verdict
- open
