# F3 — the token's audience is the target function name; its lifetime is 60s

## .the fork
- audience: none · the service · the function
- lifetime: 60s · 5m · the session's

## .taken — the function, 60s
- the endpoint reads its own name from the lambda `Context.functionName`, which aws supplies and no caller can set
- so a token captured from a `getLesson` call cannot be replayed at `setLessonReservation`
- 60s covers a cold start plus retries; a leaked token dies within a minute

## .rework — clean
- both are mint-side defaults and one verify comparison

## .confidence — 80%
- a retry through `askLambdaEndpoint` re-mints (F2), so only the aws client's own in-call retries reuse a token, and those back off in seconds, inside 60s. the caller may raise the life
- the endpoint's clock skew is 5s, for clock drift alone: a 30s skew would have widened a leaked token's window from 60s to 90s, to carry a retry that never reuses its token

## .where
- `1.vision.yield.md` — the token

## .verdict
- open
