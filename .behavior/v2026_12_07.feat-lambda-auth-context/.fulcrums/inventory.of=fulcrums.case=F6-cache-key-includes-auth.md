# F6 — the response cache key includes `auth`

- **fork.** key the cache on the event alone · or on the event and the auth
- **taken.** event and auth. a key on the event alone serves one user's answer to another
- **rework.** clean — `getAskLambdaCacheKeyEvent` already merges the auth into the key; it now merges the value rather than the claims
- **confidence.** 95%
- **where.** `askLambdaEndpoint/cache/getAskLambdaCacheKeyEvent.ts`
