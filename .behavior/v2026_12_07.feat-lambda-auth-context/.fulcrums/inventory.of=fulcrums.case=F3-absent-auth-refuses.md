# F3 — a declared `auth` with no frame auth refuses `absent`; the schema decides anonymous

- **fork.** refuse an absent auth · or pass `undefined` and let the schema decide
- **taken.** refuse. an absent key means a call site forgot to forward, which differs from a forwarded anonymous caller (`{ user: null }`); the two must not read alike
- **cost.** the rollout order is strict: every caller of an endpoint must forward before that endpoint declares `auth`, or its live calls refuse. svc-frontdesk names `askLambdaEndpoint` on 138 lines across 16 sdk files, so the adoption tree must move callers first, per endpoint. `case=4` and the readme name that order
- **fallback.** an endpoint author who must declare early can widen the schema to admit an absent value (`.optional()`), and so opt in to the read-as-anonymous behavior on purpose, per endpoint. the sdk would pass the absent value to the schema rather than refuse first. that is a one-branch rework
- **rework.** clean — one branch in the parse middleware
- **confidence.** 80%
- **where.** the auth parse middleware; `LambdaAuthRefusedError` reasons `absent` and `shape`
