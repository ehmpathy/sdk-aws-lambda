# F1 — the forwarded value rides as `auth` beside `trail`, as is

- **fork.** carry the value itself (`{ event, trail, auth }`) · or wrap it in a token or envelope (`auth: { context }`, `auth: { token }`)
- **taken.** the value itself. a forward has no signature to carry, so a wrapper adds a key with no purpose; `trail` rides the same way
- **rework.** clean — one key in `getLambdaPayload` and the frame reader
- **confidence.** 90%. a future need for frame metadata (a version) could want a wrapper; none is known
- **where.** `askLambdaEndpoint/serde/getLambdaPayload.ts`, `lambdaEndpointWire/frame/asContempFrame.ts`
