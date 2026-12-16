# F10 — adoption needs the contemp dialect, so each endpoint moves in three ordered steps

- **the read.** in the representative downstream consumer, each gateway call to a downstream lambda sends the ancient flat body (`struct: { payload: 'ancient' }`), and the downstream handlers run on an older handler library, not `forAsk` (`.archive/.fulcrums/` F11)
- **the fork.** carry `auth` only on the contemp frame (F9), so adoption migrates each endpoint and call · or invent a carrier inside the ancient flat body, so no migration is needed
- **taken.** the contemp frame alone. a flat body has no slot that is not the body, and the wish forbids the body as the source of the caller. so a forward needs a frame, and a frame needs a handler that unwraps it
- **cost.** per endpoint, in order:
  1. move the handler onto `genLambdaEndpoint.forAsk`, on this release or later. it reads both dialects, so the gateway's ancient calls still run. a release before this one cannot unwrap a frame that carries `auth`: main's `getIsWrappedPayload` requires exactly two keys (`case=4` `[t2]`, c16)
  2. at each gateway call site: drop `struct: { payload: 'ancient' }` and pass `auth`. in that consumer, each sdk wrapper takes only `event` and passes one module-level caller context, so each wrapper first gains a per-request context to carry `auth`
  3. declare `schema.context.auth` on the endpoint (F3: only after step 2 is live for all its callers)
- **rework.** clean for this sdk; the cost lands on the adoption trees
- **confidence.** 85%. that the ancient struct exists because the handlers cannot unwrap a frame is inferred from F11's read, not from a comment at the call site
- **where.** `1.vision.yield.md` — the outcome world, assumptions, what is awkward; `case=4`
