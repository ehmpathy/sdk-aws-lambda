# F28 — the lifted token stays on the lambda context object, and two frame emitters stay for this tree

## .the fork
- (a) `genTrailMiddleware` lifts the token for every wrapper carrier, the verify step clears it, and no handler context carries it
- (b) a frame reader hands the token straight to verify, so no middleware ever puts it on the context
- (c) `getLambdaPayload` delegates to `asFramedPayload`, and `contempFrameEmittersAgree.test.ts` goes

## .the read that raised it
- the l3 `enroll-impl-arch-defects` lane, i005 defects 2, 3, and 5

## .taken — (a), and the emitters left
- the token sits on the aws context object, which no sdk path hands a handler: `forAsk` builds its invoke context in `asContextOfInvoke` from `log` and `auth` alone, and `forSqs` reads `log` alone from the lambda context (`genLambdaEndpoint.forSqs.perBatch.ts`, `perRecord.ts`)
- the agreement of the two emitters is policed by `contempFrameEmittersAgree.test.ts`, which this tree extended to the `auth` key
- (c) edits shipped frame code on both loci, and the wish bounds this tree to the auth context

## .rework — clean
- (b) and (c) are each one operation and its tests

## .confidence — 65%
- low part: the same reviewer raised the emitters in three rounds, so a later reader may want it done

## .where
- `genTrailMiddleware.ts`; `asContextOfInvoke.ts`; `getLambdaPayload.ts`; `asFramedPayload.ts`

## .verdict
- open
