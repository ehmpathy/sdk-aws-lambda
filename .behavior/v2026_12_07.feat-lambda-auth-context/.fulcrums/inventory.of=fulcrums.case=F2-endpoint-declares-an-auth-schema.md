# F2 — an endpoint declares `auth: { schema }`, a parse of shape, never a verify

- **fork.** a zod schema the endpoint declares (`context.auth` typed by it) · or a bare generic (`forAsk<TAuth>`) with no runtime parse · or no declaration, `context.auth: unknown`
- **taken.** a schema. the endpoint parses at its boundary, as it does the input; a drifted gateway is caught as `shape` rather than read as `undefined` deep in a handler
- **rework.** clean — the declaration is one optional key on `forAsk`
- **confidence.** 85%. the commander may see even a shape parse as more than a forward needs; a bare generic is the fallback
- **where.** `genLambdaEndpoint.forAsk.ts`, a new auth parse middleware
