# inventory.of=fulcrums

each fork best-guessed in the vision. one entry per line: `inventory.of=fulcrums.case=F$n-$slug.md`.

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | the gateway signs a fresh context; the session jwt is not forwarded alone | clean | open | 90% |
| F2 | `askLambdaEndpoint` mints one token per invoke from a signer in context | clean | open | 75% |
| F3 | the token's audience is the target function name; its lifetime is 60s | clean | open | 80% |
| F4 | an auth-declared endpoint refuses an absent token; anonymous rides as signed claims | clean | answered, by logic | 85% |
| F5 | an asymmetric signature: the endpoint keeps only a public key | clean | open | 90% |
| F6 | the jwt library — `simple-jwt-auth`, the ecosystem's own | clean | open | 85% |
| F7 | v1 covers the `forAsk` family alone; `forApiGateway` and `forSqs` declare no `auth` | clean | open | 85% |
| F8 | the contradiction check is an endpoint-declared `covers({ payload, claims })` | clean | open | 75% |
| F9 | `auth` rides as a third wrapper key; rollout is endpoint-first | dirty after release | open | 80% |
| F10 | a hop forward (svc-lessons → svc-rentals, on the surfer's behalf) is out of v1 | clean | answered for v1, by logic | 70% |
| F11 | the verify is a `forAsk` option only, not a standalone step | clean | open | 70% |
| F12 | `trust` is one list of `{ issuer, kid, key }`; a prep deployment also trusts the endpoint's own acceptance suite | clean | open | 75% |
| F13 | a refusal's wire class stays `ConstraintError`; the reason rides in `details.reason` | clean | open | 80% |
| F14 | `runLambdaEndpoint.onReferenced` takes `auth` on its input, never as a second argument | clean | open | 85% |
| F15 | the `contradicted` refusal carries `reason` alone, since `covers` is a predicate | clean | open | 75% |
| F16 | `getLambdaAuthClaimsVerified` takes one input object, with no context split | clean | open | 70% |
| F17 | `now` is an optional time seam on the mint and the verify | clean | open | 65% |
| F18 | the raw token rides the context until the verify step clears it | clean | open | 70% |
| F19 | a flat event shaped `{ event, trail, auth: { token } }` reads as a frame | dirty after release | open | 75% |
| F20 | audience equals `Context.functionName` is proven by a deployed acceptance run, not this tree | clean | open | 60% |
| F21 | test fixtures keep one positional argument; the mint keeps the `as*` prefix | clean | open | 60% |
| F22 | the endpoint reads only the trust key a token names | clean | open | 80% |
| F23 | introspection answers ahead of the auth verify | clean | open | 75% |
| F24 | the raw invoke a handler reads is cut of its live token | clean | open | 85% |
| F25 | the caller's private key getter stays the caller's, and the mint runs once per invoke | clean | open | 70% |
| F26 | the response cache key joins the signed claims through one small transformer | dirty after release | open | 65% |
| F27 | `auth` stays optional on the declaration; the claims type comes from `auth` alone, and a sink guard backs it at runtime | clean | open | 75% |
| F28 | the lifted token stays on the lambda context object; the two frame emitters now share `asContempFrame` | clean | open | 65% |
| F29 | the clock cells and the real-module join prove below the blackbox grain, with a dream each for the port | clean | open | 60% |
| F30 | transformer unit tests stay data-driven caselists, not `given/when/then` | clean | open | 70% |
| F31 | the verify orchestrator and the trust reader are proven through the endpoint, not a file each | clean | open | 65% |
| F32 | the custom claims ride under a `caller` key of the jwt body, renamed from `claims` before release | clean | open | 70% |
| F33 | thrown-error snapshots keep the three-field caller view | clean | open | 65% |
| F34 | the acceptance snapshots keep the sdk error layout, and the clock cells stay at unit grain | clean | open | 65% |
| F35 | the refusal envelope stays as shipped, and its glyph is flagged to the commander | dirty after release | open | 60% |