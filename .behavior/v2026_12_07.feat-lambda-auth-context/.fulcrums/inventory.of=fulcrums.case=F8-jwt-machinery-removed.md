# F8 — the jwt machinery and `simple-jwt-auth` are removed

- **fork.** keep the signed path as an opt-in beside the forward · or remove it
- **taken.** remove. it was built for an objective the commander withdrew; an unused verify path is a second contract to keep, and a dependency with no caller
- **rework.** clean — it is unreleased, so removal breaks no consumer; the archive keeps the design
- **confidence.** 95%
- **where.** `src/domain.operations/lambdaAuth/` (token, signer, trust, verify), the verify middleware, `package.json`
