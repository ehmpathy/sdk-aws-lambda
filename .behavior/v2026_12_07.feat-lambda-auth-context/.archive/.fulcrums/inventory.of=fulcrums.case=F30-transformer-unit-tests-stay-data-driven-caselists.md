# F30 — transformer unit tests stay data-driven caselists

## .the fork
- (a) a pure transformer's unit test is a `TEST_CASES` table run through `test(...)`, the form `rule.prefer.data-driven` names for transformers
- (b) each such test is rewritten as `given` / `when` / `then`

## .the read that raised it
- the l1 lane `mech-given-when-then` (i001 nitpick 2), sixteen files

## .taken — (a)
- `rule.prefer.data-driven` says to prefer data-driven caselist tests, especially for unit tests of transformers. `rule.require.given-when-then` lists unit tests as recommended, never required
- the sixteen files are transformers and predicates (`asNumericDate`, `getOneTrustKeyMatched`, `isLambdaAuthTokenFault`, and kin): a table of input and output reads at a glance, and a `given/when/then` frame around each case adds depth with no scene to name
- the files that set a scene up (a handler, a signer, a cache) are already `given/when/then`

## .rework — clean
- (b) is mechanical, file by file

## .confidence — 70%
- low part: the two rules disagree on this case, and a reviewer may take the other side

## .where
- the `lambdaAuth/*.test.ts` transformers, `asZodIssuesMessage.test.ts`, `getZodIssuesSummary.test.ts`, `asEventOnwireRedacted.test.ts`, and `isAskEventEnvelope.test.ts`

## .verdict
- open
