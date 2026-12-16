# F9 — `auth` rides as a third wrapper key; rollout is endpoint-first

## .the fork
- (a) a third key: `{ event, trail, auth: { token } }`
- (b) inside the trail: `{ event, trail: { exid, auth } }`
- (c) a new wrapper version key

## .taken — (a)
- (b) overloads `trail`, which is one lineage value (`domain.terms/trail.md`: never a transport bag)
- (c) adds a version knob for one field

## .the cost of (a), read
- `getIsWrappedPayload` accepts exactly the keys `event` and `trail` (`src/domain.operations/lambdaEndpointWire/frame/getIsWrappedPayload.ts:40`)
- so an endpoint on an older sdk reads a three-key frame as a flat body; its schema refuses it, or worse, accepts it
- so the endpoint upgrades before any caller sends auth. a caller sends `auth` only when it has a signer, so every extant call keeps the two-key frame

## .rework — clean before release, dirty after
- once a release ships the wire shape, a change breaks every caller and endpoint on it

## .confidence — 80%
- the rollout order is natural (the endpoint is the party that demands auth) but no mechanism enforces it

## .where
- `1.vision.experience.case=6.a-new-caller-meets-an-old-endpoint.md`

## .verdict
- open
