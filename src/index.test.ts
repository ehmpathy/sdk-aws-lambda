import { type IsoTimeStamp, isIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import * as sdk from './index';

/**
 * .what = pins the surface a migrant swaps their import TO
 * .why = case=1 is the wish's literal done-when — a repo drops
 *        `simple-lambda-testing-methods` and swaps to this package. that swap is
 *        possible only if the successor for each retired family is reachable
 *        from the package ROOT (fulcrum F4).
 *
 *        every other test in this drive imports by deep relative path, so not one
 *        of them would notice if an export fell out of the barrel. the migrant
 *        would notice immediately, and only they would.
 */
describe('[case1] the migrant swaps the import', () => {
  given('a repo that retires the simple-lambda-* test family', () => {
    when('[t0] it reaches for the referenced-invoke successor', () => {
      then('runLambdaEndpoint is exported, with both boundaries', () => {
        // invokeHandlerForTesting → onReferenced (20 repos / 318 sites)
        // invokeLambdaForTesting → onSerialized (24 repos / 519 sites)
        expect(typeof sdk.runLambdaEndpoint.onReferenced).toEqual('function');
        expect(typeof sdk.runLambdaEndpoint.onSerialized).toEqual('function');
      });

      then(
        'onReferenced takes no locus, so the barred cell cannot be asked for',
        () => {
          // referenced × cloud is unrepresentable BY ARITY, never policed
          // (define.lambda-endpoint-run-boundary). the arity is the guard, so it
          // is the arity this pins.
          expect(sdk.runLambdaEndpoint.onReferenced.length).toEqual(1);
        },
      );
    });

    when('[t1] it reaches for the event-factory successors', () => {
      then('all five sources are exported, and no sixth is invented', () => {
        // createExample{APIGateway,SNS,SQS,Kinesis,S3}Event → asLambdaEvent.from$Source
        // (wish A2 — 8 repos / 254 sites)
        expect(Object.keys(sdk.asLambdaEvent).sort()).toEqual([
          'fromApiGateway',
          'fromKinesis',
          'fromS3',
          'fromSns',
          'fromSqs',
        ]);
      });

      then('there is deliberately no fromAsk', () => {
        // the ask source wraps naught — the event IS the payload — so a factory
        // for it would be an identity function.
        expect('fromAsk' in sdk.asLambdaEvent).toEqual(false);
      });

      then('the schema family covers sqs, sns, and kinesis', () => {
        // every record source has both halves (`rule.require.event-source-symmetry`)
        expect(Object.keys(sdk.asLambdaEventSchema).sort()).toEqual([
          'fromKinesis',
          'fromSns',
          'fromSqs',
        ]);
      });

      then('the endpoint family names every variant as a key', () => {
        // a variant exported bare beside the family is a defect
        // (`rule.forbid.unqualified-variant-exports`), so the key set is the clamp
        expect(Object.keys(sdk.genLambdaEndpoint).sort()).toEqual([
          'forApiGateway',
          'forAsk',
          'forKinesis',
          'forSns',
          'forSqs',
        ]);
        expect(Object.keys(sdk.genLambdaEndpoint.forSqs).sort()).toEqual([
          'perBatch',
          'perRecord',
        ]);
        expect(Object.keys(sdk.genLambdaEndpoint.forKinesis).sort()).toEqual([
          'perBatch',
          'perRecord',
        ]);
        expect(Object.keys(sdk).filter((key) => key.startsWith('for'))).toEqual(
          [],
        );
      });
    });

    when('[t2] it needs a lambda context to hand a handler', () => {
      then('asLambdaContext is exported', () => {
        expect(typeof sdk.asLambdaContext).toEqual('function');
      });

      then('it is the jest-free half, so it may ship', () => {
        // createTestContext's createMockLog calls jest.fn() and must stay
        // private (case=6). this is the portable half that travels instead.
        // 🟡 the claim is REACHABILITY — a call through the built barrel that
        //    resolves with no jest import in its graph. so the literal is the
        //    right assertion, never `expect.any(String)`: an `any` read passes
        //    on the empty string, which a broken default would also produce.
        expect(sdk.asLambdaContext().functionName).toEqual(
          'run-lambda-endpoint',
        );
      });
    });

    when('[t3] it needs to READ what a run of an endpoint answers', () => {
      // 🔴 every assertion here names one export BY HAND, so a NEW export is
      //    invisible to all of them — a guard whose own update is manual drifts.
      //    `[t4]`'s KEY-SET assertion is the repair, and it fails loud on the
      //    next added export rather than let it slip past.
      //
      //    the narrows are not an extra. `onReferenced` returns
      //    `TOutput | Envelope`, and typescript refuses a field read on a union
      //    unless the field is on EVERY arm — so absent these at the root a
      //    migrant's only way to a field is an `as` cast, the exact defect
      //    case=2 promised the type would remove (rule.forbid.as-cast).
      then('both narrows ship — the error arm AND the output arm', () => {
        // the error narrows are a DIALECT PAIR now (F22): contemp reads the
        // codec-versioned tag (exact), ancient reads the flat shape.
        expect(typeof sdk.isLambdaEndpointErrorEnvelopeContemp).toEqual(
          'function',
        );
        expect(typeof sdk.asLambdaEndpointErrorEnvelopeContemp).toEqual(
          'function',
        );
        expect(typeof sdk.isLambdaEndpointErrorEnvelopeAncient).toEqual(
          'function',
        );
        expect(typeof sdk.asLambdaEndpointErrorEnvelopeAncient).toEqual(
          'function',
        );

        // 🔴 the SUCCESS arm. it is the MAJORITY read — most assertions read the
        //    handler's own output — and the vision named only its error twin.
        expect(typeof sdk.asLambdaEndpointOutput).toEqual('function');
      });

      then('the contemp narrow reads the contemp envelope', () => {
        // contemp is the default dialect on the CALL, so the contemp narrow is
        // the one a default caller reaches for.
        const envelope = sdk.asLambdaEndpointErrorEnvelopeContemp({
          error: {
            _serde: 'LambdaEndpointError::contemp',
            class: 'ConstraintError',
            message: 'the uuid names no known surfer',
          },
        });
        expect(envelope.error.class).toEqual('ConstraintError');
      });

      then(
        'the output narrow returns the output, and refuses an envelope',
        () => {
          expect(sdk.asLambdaEndpointOutput({ found: true })).toEqual({
            found: true,
          });

          // fails LOUD rather than hands back an envelope typed as an output
          expect(() =>
            sdk.asLambdaEndpointOutput({
              error: {
                _serde: 'LambdaEndpointError::contemp',
                class: 'ConstraintError',
                message: 'nope',
              },
            }),
          ).toThrow('never an output');
        },
      );
    });

    // 🔴 the DRIFT CLAMP for every hand-named assertion above.
    //
    //    the list is EXPLICIT rather than a snapshot. hand-maintained is the
    //    cost; it FAILS LOUD the moment the barrel changes, which is the point.
    //    when it fails, answer: does a migrant need this export, and is it
    //    asserted above?
    when('[t4] the barrel itself grows', () => {
      then(
        'every RUNTIME export is accounted for, so a new one cannot slip in',
        () => {
          expect(Object.keys(sdk).sort()).toEqual([
            'BadRequestError',
            'GeneratedFile',
            'HttpStatusCode',
            'LambdaCredentialsAbsentError',
            'LambdaDomainObjectNotCapturableError',
            'LambdaDomainObjectRefUnbindableError',
            'LambdaEndpoint',
            'LambdaEndpointError',
            'LambdaEndpointRefusedError',
            'LambdaFunctionNotFoundError',
            'LambdaIntrospectionBlockedError',
            'LambdaIntrospectionNotSupportedError',
            'LambdaServiceNotFoundError',
            'asApiGatewayResponseSchema',
            'asCacheWithoutSet',
            'asContextTrailed',
            // the run-boundary + event-source surface this wish adds — each
            // asserted individually above. ⚠️ NO count is stated: a count goes
            // stale as the surface grows, which is the very drift this
            // told-guard exists to catch.
            'asLambdaContext',
            'asLambdaEndpoint',
            'asLambdaEndpointErrorEnvelopeAncient',
            'asLambdaEndpointErrorEnvelopeContemp',
            'asLambdaEndpointOutput',
            'asLambdaEvent',
            // the validate direction of the event-source axis — asserted in `[t1]`
            'asLambdaEventSchema',
            // the http opt-in surface: the cast any http client spreads into its request
            'asTrailExidHeaders',
            'askLambdaEndpoint',
            'delLambdaSdks',
            'genApiGatewayRequestEventNormalizationMiddleware',
            'genConstraintErrorMiddleware',
            'genContentTypeCoherenceMiddleware',
            'genInternalServiceErrorMiddleware',
            'genIntrospectionMiddleware',
            'genIoLoggerMiddleware',
            'genLambdaEndpoint',
            'genServiceSdk',
            'genTrailMiddleware',
            'genZodEventValidationMiddleware',
            'genZodInputValidationMiddleware',
            'genZodOutputValidationMiddleware',
            'getAllLambdaContracts',
            'getAllLambdaFunctionsByPrefix',
            'getAskLambdaCacheKey',
            'getOneLambdaContract',
            // 🟡 these two are NOT asserted above, and deliberately so. this case
            //    is the simple-lambda-* MIGRANT's surface, and a migrant needs
            //    neither — they serve a consumer who assembles their own
            //    validation step, so the order-ambiguity of the middleware export
            //    never reaches them (`src/index.ts`, above their export). they sit
            //    on this list because the list is EXHAUSTIVE over runtime keys,
            //    never because `[case1]` covers them.
            'getValidatedInput',
            'getValidatedOutput',
            'isApiGatewayResponse',
            'isLambdaEndpointErrorEnvelopeAncient',
            'isLambdaEndpointErrorEnvelopeContemp',
            'runLambdaEndpoint',
          ]);
        },
      );
    });

    /**
     * 🔴 the TYPE half of the barrel. `[t4]` reads `Object.keys(sdk)`, so it
     * sees runtime values and NO type export at all — delete one and every unit
     * test stays green, because a type has no runtime key to be absent from.
     * the migrant's build breaks; ours does not.
     *
     * .how = the annotations below ARE the assertion. a removed type export is a
     *   compile error here, so the TYPE GATE is the clamp and the runtime body
     *   merely keeps the bindings live.
     */
    when('[t5] the barrel grows a TYPE export', () => {
      then('every type this wish adds is reachable from the root', () => {
        const dialect: sdk.LambdaEndpointDialect = 'ancient';
        const locus: sdk.LambdaEndpointLocus = 'local';

        const envelope: sdk.LambdaEndpointErrorEnvelope<'ancient'> = {
          errorMessage: 'the uuid names no known surfer',
          errorType: 'BadRequestError',
        };

        const run: sdk.LambdaEndpointRunOutput<{ found: boolean }, 'contemp'> =
          { found: true };

        const handler: sdk.LambdaEndpointHandlerReferenced<
          { uuid: string },
          { found: boolean }
        > = async () => ({ found: true });

        expect(dialect).toEqual('ancient');
        expect(locus).toEqual('local');
        expect(envelope.errorType).toEqual('BadRequestError');
        expect(run).toEqual({ found: true });
        expect(typeof handler).toEqual('function');
      });

      /**
       * .what = the refusal opt's type is reachable from the root (sdk-aws-lambda#77)
       * .why = a consumer that stores or forwards the opt must name its type; the annotation is the
       *        clamp, so a removed `export type { LambdaEndpointRefusal }` is a compile error here
       */
      then('LambdaEndpointRefusal is reachable from the root', () => {
        const refusal: sdk.LambdaEndpointRefusal = { as: 'ConstraintError' };
        expect(refusal.as).toEqual('ConstraintError');
      });

      /**
       * .what = `FrozenDeep` stays importable from the root, now that type-fns owns it
       *         (ehmpathy/sdk-aws-lambda#48 step 2)
       * .why = a consumer that names `FrozenDeep` from this sdk must change no import. the
       *        re-export is a type, so only this compile proves it — and the brand line proves
       *        the root names the type with the primitive arm, never a stale twin of it
       */
      then('FrozenDeep is reachable from the root, and keeps a brand', () => {
        const at = isIsoTimeStamp.assure(new Date('2026-10-01').toISOString());

        const frozen: sdk.FrozenDeep<{ at: IsoTimeStamp }> = { at };
        const forwarded: IsoTimeStamp = frozen.at;

        expect(forwarded).toEqual(at);
      });

      /**
       * .what = the decoded event types are reachable from the root
       * .why = a consumer whose `invoke` is declared apart from the call site must name what
       *        `asLambdaEventSchema.from*({ payload })` hands it; only this compile proves it
       */
      then(
        'SnsEventDecoded and KinesisStreamEventDecoded are reachable',
        () => {
          const sns: sdk.SnsEventDecoded<{
            id: string;
          }>['Records'][number]['Sns']['Message'] = { id: 'n-1' };
          const kinesis: sdk.KinesisStreamEventDecoded<string>['Records'][number]['kinesis']['data'] =
            'a log line';
          expect(sns.id).toEqual('n-1');
          expect(kinesis).toEqual('a log line');
        },
      );

      /**
       * .what = the record-source endpoint types are reachable from the root
       * .why = a consumer whose `invoke` is declared apart from the call site must name what
       *        `forSns` and `forKinesis.*` hand it; only this compile proves it
       */
      then(
        'SqsEventBodyDecoded and the sns + kinesis endpoint types are reachable',
        () => {
          const sqsBody: sdk.SqsEventBodyDecoded<{
            id: string;
          }>['Records'][number]['body'] = { id: 'm-1' };
          const snsRecord: sdk.SnsRecord<{
            headers: sdk.SnsHeadersOnwire;
            payload: { id: string };
          }>['payload'] = { id: 'n-1' };
          const kinesisRecord: sdk.KinesisRecord<{
            payload: string;
          }>['payload'] = 'a click';
          const ref: sdk.RecordSuccessRef = { id: 'seq-1' };
          const snsInput: keyof sdk.ForSnsInput<undefined, unknown> = 'invoke';
          const kinesisInputs: [
            keyof sdk.ForKinesisPerRecordInput<unknown>,
            keyof sdk.ForKinesisPerBatchInput<unknown>,
          ] = ['invoke', 'invoke'];
          expect([
            sqsBody.id,
            snsRecord.id,
            kinesisRecord,
            ref.id,
            snsInput,
            ...kinesisInputs,
          ]).toEqual([
            'm-1',
            'n-1',
            'a click',
            'seq-1',
            'invoke',
            'invoke',
            'invoke',
          ]);
        },
      );
    });
  });
});
