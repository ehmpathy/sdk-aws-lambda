# F23 — introspection answers ahead of the auth verify

## .the fork
- (a) introspection stays ahead of verify: an auth endpoint in `prep` answers `{ introspect: 'schema' }` with no token
- (b) verify runs first: introspection needs a token, so codegen must mint one for each endpoint it reads

## .the read that raised it
- the l3 `enroll-impl-behavior-intent` lane: "no token, no call" against an unauthenticated schema read

## .taken — (a)
- introspection returns the endpoint's json-schema and never runs the handler; it carries no caller data
- it exists for codegen that reads the published face of every endpoint, with no signer in hand
- it is off in prod (`env.access`), so the exemption reaches `prep` and `test` only
- the vision's promise is that the handler receives its caller only once verified; introspection runs no handler, so the promise stays true
- a test pins the exemption, so a later reorder of the chain is a red test and a choice

## .rework — clean
- move the introspection middleware after the verify middleware; one array entry, and the codegen path gains a signer

## .confidence — 75%
- low part: the schema of an auth endpoint shows the shape of its inputs to a caller with no token, in prep

## .where
- `genLambdaEndpoint.forAsk.ts` middleware chain; `genLambdaEndpoint.forAsk.auth.test.ts` `[case9]`

## .verdict
- open
