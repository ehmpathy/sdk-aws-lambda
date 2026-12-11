import { getError, given, then, when } from 'test-fns';
import { z } from 'zod';

import type { LambdaAuthTrustEntry } from '@/src/domain.objects/LambdaAuthContext';
import { genLambdaEndpoint } from '@/src/domain.operations/genLambdaEndpoint/genLambdaEndpoint';
import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';

import { asLambdaEndpointErrorEnvelopeContemp } from './dialect/isLambdaEndpointErrorEnvelope';
import { onReferenced } from './runLambdaEndpoint.onReferenced';

const FUNCTION_NAME = 'svc-jobs-prod-getJob';

const genAuthed = (trust: LambdaAuthTrustEntry[]) =>
  genLambdaEndpoint.forAsk({
    schema: {
      input: z.object({ job: z.string() }),
      output: z.object({ as: z.string() }),
    },
    auth: {
      trust,
      claims: z.object({ as: z.string() }),
      covers: () => true,
    },
    invoke: async (_input, { auth }) => ({ as: auth.claims.as }),
  });

describe('runLambdaEndpoint.onReferenced with a signer', () => {
  given(
    '[case1] a handler built in-test, whose trust names a test public key',
    () => {
      when(
        '[t0] the run carries claims signed by the matched test signer',
        () => {
          then('the handler runs with context.auth.claims', async () => {
            const pair = await genLambdaAuthKeyPairForTest({
              issuer: 'svc-gateway',
            });
            const handler = genAuthed([pair.entry]);
            const output = await onReferenced({
              event: { job: 'j1' },
              handler,
              context: { functionName: FUNCTION_NAME },
              auth: { claims: { as: 'customer' }, signer: pair.signer },
            });
            expect(output).toEqual({ as: 'customer' });
          });
        },
      );

      when('[t1] the run carries claims signed by another test signer', () => {
        then('the run is refused with reason forged', async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const other = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const handler = genAuthed([pair.entry]);
          const output = await onReferenced({
            event: { job: 'j1' },
            handler,
            context: { functionName: FUNCTION_NAME },
            auth: { claims: { as: 'customer' }, signer: other.signer },
          });
          const envelope = asLambdaEndpointErrorEnvelopeContemp(output);
          expect(envelope.error.details).toMatchObject({ reason: 'forged' });
        });
      });

      when('[t2] the run carries no signer', () => {
        then('the run is refused with reason absent', async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const handler = genAuthed([pair.entry]);
          const output = await onReferenced({
            event: { job: 'j1' },
            handler,
            context: { functionName: FUNCTION_NAME },
          });
          const envelope = asLambdaEndpointErrorEnvelopeContemp(output);
          expect(envelope.error.details).toMatchObject({ reason: 'absent' });
        });
      });

      when('[t3] the run sets no function name', () => {
        then(
          'the token binds the default name the handler reads as its own',
          async () => {
            const pair = await genLambdaAuthKeyPairForTest({
              issuer: 'svc-gateway',
            });
            const handler = genAuthed([pair.entry]);
            // the run mints for the function name it reports to the handler, so a match is by construction
            const output = await onReferenced({
              event: { job: 'j1' },
              handler,
              auth: { claims: { as: 'customer' }, signer: pair.signer },
            });
            expect(output).toEqual({ as: 'customer' });
          },
        );
      });
    },
  );

  given('[case2] a signer on the ancient dialect', () => {
    when('[t0] the run declares struct.payload ancient', () => {
      then('the run is refused, never sent unsigned', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        const handler = genAuthed([pair.entry]);
        const error = await getError(
          onReferenced({
            event: { job: 'j1' },
            handler,
            struct: { payload: 'ancient' },
            auth: { claims: { as: 'customer' }, signer: pair.signer },
          }),
        );
        expect(error.message).toContain('a signer needs the contemp dialect');
      });
    });
  });
});
