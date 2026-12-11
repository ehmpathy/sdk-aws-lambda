# seed S1 — forward the decoded auth, never verify it at every endpoint

## .said

arent lambdas already only accessible from within iam grants?

seems like we had a confusion on the objective. the objective is for a trusted caller to be able to forward their decode of auth. not for every downstream endpoint to have to learn how to decode and verify auth. know what i mean? see how ahbode/svc-gateway already separates and handles auth for everyone. we just want to be able to forward a ContextOfAuth downstream.

rewrite the wish to clarify this, archive the old wish and the old stones into $route/.archive, and then hard rewind your route back to vision.

## .settled

- the first take was wrong: it made each endpoint verify a signed token. the real objective is a forward, so a trusted caller hands its own decoded auth to the endpoint it invokes
- an iam grant already gates who may invoke a lambda, so the invoke boundary is the trust boundary
- svc-gateway owns decode and verify for everyone; no downstream endpoint learns to do either
- the unit that crosses is a `ContextOfAuth`
- the wish is rewritten, the old wish and stones live in `.archive`, the route is rewound to vision

## .landed

| where | what |
|---|---|
| `0.wish.md` | rewritten around the forward |
| `.archive/` | old wish, stones, guards, yields, fulcrums, reviews |
| route | rewound to `1.vision` |
