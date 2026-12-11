# F20 — audience equals `Context.functionName` is proven by a deployed acceptance run, not this tree's integration suite

## .the fork
- (a) leave the real-aws proof to the follow-up that mints at the gateway, where a deployed endpoint exists
- (b) add a cloud-locus integration run against real aws in this tree

## .the read that raised it
- `r9 nitpick.2` (ergo-friction-hazards): the `aud == functionName` contract is argued, never run against aws

## .taken — (a)
- this tree changes `sdk-aws-lambda` alone (wish bound); a real run needs a deployed function with a key in ssm, which `provision/` stages for the acceptance suite
- the in-process runs fix `functionName` through `asLocalRunIdentity`, the same slug the mint binds
- a mismatch fails closed: the endpoint refuses every call as `audience`, so the first deployed run shows it at once

## .rework — clean
- add a blackbox acceptance case against the demo infra

## .confidence — 60%
- low part: the claim is argued over `@types/aws-lambda` and unmeasured

## .where
- `blackbox/`; dream `v2026_12_08.cloud-audience-acceptance`

## .verdict
- open
