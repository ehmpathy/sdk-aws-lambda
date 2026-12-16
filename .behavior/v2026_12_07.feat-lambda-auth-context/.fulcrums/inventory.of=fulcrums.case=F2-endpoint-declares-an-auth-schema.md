# F2 — an endpoint declares `schema.context.auth`, a parse of shape, never a verify

- **fork.** a zod schema the endpoint declares (`context.auth` typed by it) · or a bare generic (`forAsk<TAuth>`) with no runtime parse · or no declaration, `context.auth: unknown`. and, for the schema, where it sits: a top-level `auth: { schema }` option · or `schema.context.auth`, beside `input` and `output`
- **taken.** a schema, at `schema: { input, output, context: { auth } }`. the endpoint parses at its boundary, as it does the input; a drifted gateway is caught as `shape` rather than read as `undefined` deep in a handler. what the handler reads from context is an extension of its context, so it is declared with the rest of its contract, and `context` (optional) is the one slot a later key extends for both enforcement and propagation
- **rework.** clean — one optional key under `schema`
- **confidence.** 95%. the location was ruled by the commander on #93 (r4946401750, r4946410386); the parse over a bare generic stays a best guess
- **where.** `genLambdaEndpoint.forAsk.ts`, a new context parse middleware
- **verdict.** location ruled: `schema.context.auth`, with `context` optional
