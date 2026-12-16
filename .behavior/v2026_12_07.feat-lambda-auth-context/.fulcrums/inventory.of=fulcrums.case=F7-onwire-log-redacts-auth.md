# F7 — the forwarded auth is not cut from the handler's raw view, and the sdk adds no log of it

- **fork.** cut `auth` from the handler's raw onwire view (`_.raw`), as the first take cut its token · or keep it whole
- **taken.** keep it whole, and `asEventOnwireRedacted` is removed. the first take cut a bearer token that would replay; a forwarded auth context is no credential, so a handler that reads `_.raw` sees what it was sent
- **checked.** the sdk does not log the frame: `genIoLoggerMiddleware.ts:63` logs `handler.input` from the unwrapped event, and `askLambdaEndpoint` has no `log.*(` call (`grepsafe 'log\.(info|debug|warn|error)\(' --path src/domain.operations/askLambdaEndpoint` → 0; the same form finds 6 under `genLambdaEndpoint`). so no new pii reaches a log through the sdk
- **rework.** clean
- **confidence.** 80%. a handler that logs its own `_.raw` would now log the auth context; that is the handler's own log, as with its body today
- **where.** `lambdaEndpointWire/frame/asEventOnwireRedacted.ts` (removed)
