# F4 — the body-vs-context `covers` check is dropped

- **fork.** keep `covers` (refuse a body whose caller disagrees with context) · or drop it
- **taken.** drop. under the forward the handler reads the caller from `context.auth`, so the body names no caller to disagree. a `covers` hook would ask each endpoint to keep two sources of the caller in sync, the exact duplication the forward removes
- **rework.** clean — `covers` can return as an optional key later with no break
- **confidence.** 75%. the first wish asked for the contradict refusal; the rewritten wish says only that the body is never the source. the commander should confirm
- **where.** `genLambdaAuthCoversMiddleware.ts` is removed
