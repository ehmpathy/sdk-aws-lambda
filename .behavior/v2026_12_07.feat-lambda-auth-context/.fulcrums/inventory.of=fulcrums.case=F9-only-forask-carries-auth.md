# F9 — only a contemp direct invoke (`forAsk`) carries `auth`

- **fork.** carry `auth` on every transport (an api gateway header, an sqs message attribute) · or on the direct invoke alone
- **taken.** direct invoke alone. the gateway reaches svc lambdas by direct invoke; an aws-delivered event comes from no trusted caller that decoded auth. `invariant.ancient-vs-contemp-callers` names the wrapper as the direct-invoke carrier
- **rework.** clean — another carrier can be added per transport later
- **confidence.** 90%
- **where.** `forApiGateway` and `forSqs` input types exclude `auth`; `askLambdaEndpoint` refuses an `auth` it cannot carry
