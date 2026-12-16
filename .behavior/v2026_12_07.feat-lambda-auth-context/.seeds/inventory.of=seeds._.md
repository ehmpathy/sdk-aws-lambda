# inventory.of=seeds

| case | title | settled |
|---|---|---|
| S1 | forward the decoded auth, never verify it at every endpoint | the objective is a forward of `ContextOfAuth` from a trusted caller; iam gates invoke; svc-frontdesk owns decode and verify |
| S2 | context types are qualified, and context is passed through | `ContextOfAuth = { auth: { user: { uuid } } }`; `Context*` labels; a passthrough of context; realistic examples; a rule dispatched upstream |
| S3 | the context schema sits beside input and output | `schema: { input, output, context: { auth } }`, `context` optional, for enforcement and propagation; a frame-intent rule dispatched upstream |

axes: `case` (one entry per utterance that changed the work)
