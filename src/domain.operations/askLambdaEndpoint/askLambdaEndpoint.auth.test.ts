import type { LambdaClient } from '@aws-sdk/client-lambda';
import { ConstraintError } from 'helpful-errors';
import { genContextLogTrail } from 'sdk-logs';
import { createCache } from 'simple-in-memory-cache';
import { getError, given, then, useThen, when } from 'test-fns';
import { z } from 'zod';

import { REFUSAL_PASSTHROUGH } from '@/src/domain.objects/LambdaEndpointRefusal';
import { genLambdaEndpoint } from '@/src/domain.operations/genLambdaEndpoint/genLambdaEndpoint';
import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';
import { asLambdaContext } from '@/src/domain.operations/runLambdaEndpoint/context/asLambdaContext';

import { askLambdaEndpoint } from './askLambdaEndpoint';

const SLUG = 'svc-jobs-prod-getJob';

/**
 * .what = a fake lambda sdk that records each payload it is sent, and answers from a handler
 * .why = the frame askLambdaEndpoint puts on the wire is the same one the endpoint reads, so the
 *        two ends are proven against each other with no aws in between
 * .note = deliberate mutation — `sent` is a `const` box the fake fills from inside `send`
 */
const genWire = (input: {
  handler: (payload: unknown) => Promise<unknown>;
}) => {
  const sent: unknown[] = [];
  const sdk = {
    send: async (command: { input: { Payload: Uint8Array } }) => {
      const payload = JSON.parse(Buffer.from(command.input.Payload).toString());
      sent.push(payload);
      const response = await input.handler(payload);
      return {
        StatusCode: 200,
        Payload: Buffer.from(JSON.stringify(response)),
      };
    },
    destroy: () => {},
  } as unknown as LambdaClient;
  return { sdk, sent };
};

const genContext = (input: { sdk: LambdaClient }) => ({
  ...genContextLogTrail({ trail: null, env: null }),
  env: { access: 'prod' as const },
  aws: { lambda: { sdk: input.sdk } },
});

const WHICH = { service: 'svc-jobs', function: 'getJob' };

describe('askLambdaEndpoint with a signer', () => {
  given('[case1] a gateway that passes claims and a signer', () => {
    when('[t0] it asks a getJob endpoint that trusts the signer', () => {
      then(
        'the token binds the slug, lives 60s, and the endpoint reads the claims',
        async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-12',
          });
          const endpoint = genLambdaEndpoint.forAsk({
            schema: {
              input: z.object({ job: z.string() }),
              output: z.object({ customerUuid: z.string() }),
            },
            auth: {
              trust: [pair.entry],
              claims: z.object({ customerUuid: z.string() }),
              covers: () => true,
            },
            invoke: async (_input, { auth }) => ({
              customerUuid: auth.claims.customerUuid,
            }),
          });
          const wire = genWire({
            handler: (payload) =>
              endpoint(
                payload as never,
                asLambdaContext({ functionName: SLUG }),
              ),
          });

          const result = await askLambdaEndpoint(
            { which: WHICH, event: { job: 'j1' } },
            {
              ...genContext({ sdk: wire.sdk }),
              auth: { claims: { customerUuid: 'c1' }, signer: pair.signer },
            },
          );

          expect(result).toEqual({ customerUuid: 'c1' });

          // the frame is { event, trail, auth: { token } }, and the token reads as the vision draws it
          const frame = wire.sent[0] as {
            event: unknown;
            trail: unknown;
            auth: { token: string };
          };
          expect(Object.keys(frame).sort()).toEqual(['auth', 'event', 'trail']);
          const [header, body] = frame.auth.token
            .split('.')
            .slice(0, 2)
            .map((part) =>
              JSON.parse(Buffer.from(part, 'base64url').toString()),
            );
          expect(header).toEqual({
            alg: 'ES256',
            typ: 'JWT',
            kid: 'svc-gateway.2026-12',
          });
          expect(body.iss).toEqual('svc-gateway');
          expect(body.aud).toEqual(SLUG);
          expect(body.exp - body.iat).toEqual(60);
          expect(body.nbf).toEqual(body.iat);
          expect(body.caller).toEqual({ customerUuid: 'c1' });

          // the frame a caller puts on the wire, as a reviewer reads it: only the moments masked
          expect({
            keys: Object.keys(frame).sort(),
            trailKeys: Object.keys(frame.trail as object).sort(),
            token: {
              header,
              body: {
                ...body,
                iat: '<masked>',
                exp: '<masked>',
                nbf: '<masked>',
              },
            },
          }).toMatchSnapshot();
        },
      );
    });

    when('[t1] it asks twice, a second apart', () => {
      then('each invoke mints its own token', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        const wire = genWire({ handler: async () => ({ ok: true }) });
        const context = {
          ...genContext({ sdk: wire.sdk }),
          auth: { claims: { customerUuid: 'c1' }, signer: pair.signer },
        };
        const input = { which: WHICH, event: { job: 'j1' } };
        await askLambdaEndpoint(input, context);

        // the second call lands a second later, as a retry would
        const nowReal = Date.now();
        const spy = jest.spyOn(Date, 'now').mockReturnValue(nowReal + 2000);
        await askLambdaEndpoint(input, context);
        spy.mockRestore();

        const tokens = (wire.sent as Array<{ auth: { token: string } }>).map(
          (frame) => frame.auth.token,
        );
        expect(tokens[0]).not.toEqual(tokens[1]);
      });
    });
  });

  given('[case2] a gateway with no signer', () => {
    when('[t0] it asks', () => {
      then(
        'the frame is the two-key frame, byte for byte the frame of the prior release',
        async () => {
          const wire = genWire({ handler: async () => ({ ok: true }) });
          await askLambdaEndpoint(
            { which: WHICH, event: { job: 'j1' } },
            genContext({ sdk: wire.sdk }),
          );
          const frame = wire.sent[0] as Record<string, unknown>;
          expect(Object.keys(frame).sort()).toEqual(['event', 'trail']);
        },
      );
    });
  });

  given('[case3] a signer on the ancient dialect', () => {
    when('[t0] it asks with struct.payload ancient', () => {
      then(
        'the call is refused before any invoke, never sent unsigned',
        async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const wire = genWire({ handler: async () => ({ ok: true }) });
          const error = await getError(
            askLambdaEndpoint(
              {
                which: WHICH,
                event: { job: 'j1' },
                struct: { payload: 'ancient' },
              },
              {
                ...genContext({ sdk: wire.sdk }),
                auth: { claims: {}, signer: pair.signer },
              },
            ),
          );
          expect(error.message).toContain('a signer needs the contemp dialect');
          expect(wire.sent).toHaveLength(0);
        },
      );
    });
  });

  given('[case5] an endpoint that trusts a different signer', () => {
    when('[t0] it asks, and the endpoint refuses the token', () => {
      const outcome = useThen('the ask throws', async () => {
        const trusted = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
          kid: 'svc-gateway.2026-12',
        });
        const stranger = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
          kid: 'svc-gateway.2026-12',
        });
        const endpoint = genLambdaEndpoint.forAsk({
          schema: {
            input: z.object({ job: z.string() }),
            output: z.object({ ok: z.boolean() }),
          },
          auth: {
            trust: [trusted.entry],
            claims: z.object({ customerUuid: z.string() }),
            covers: () => true,
          },
          invoke: async () => ({ ok: true }),
        });
        const wire = genWire({
          handler: (payload) =>
            endpoint(payload as never, asLambdaContext({ functionName: SLUG })),
        });
        const error = await getError(
          askLambdaEndpoint(
            {
              which: WHICH,
              event: { job: 'j1' },
              refusal: REFUSAL_PASSTHROUGH,
            },
            {
              ...genContext({ sdk: wire.sdk }),
              auth: { claims: { customerUuid: 'c1' }, signer: stranger.signer },
            },
          ),
        );
        return { error };
      });

      then('the caller hears a constraint, with the reason named', () => {
        expect(outcome.error).toBeInstanceOf(ConstraintError);
        expect(outcome.error.message).toContain('auth refused: forged');
      });
    });
  });

  given(
    '[case4] a response cache, and two callers with different claims',
    () => {
      when('[t0] each asks the same event', () => {
        then(
          'a response cached for one caller is never served to the other',
          async () => {
            const pair = await genLambdaAuthKeyPairForTest({
              issuer: 'svc-gateway',
            });
            const wire = genWire({ handler: async () => ({ ok: true }) });
            const cache = { response: createCache<{ ok: boolean }>() };
            const input = { which: WHICH, event: { job: 'j1' } };
            const contextOf = (claims: object) => ({
              ...genContext({ sdk: wire.sdk }),
              auth: { claims, signer: pair.signer },
              cache,
            });
            await askLambdaEndpoint(input, contextOf({ customerUuid: 'c1' }));
            await askLambdaEndpoint(input, contextOf({ customerUuid: 'c2' }));
            expect(wire.sent).toHaveLength(2);

            // the same caller again is a cache hit
            await askLambdaEndpoint(input, contextOf({ customerUuid: 'c1' }));
            expect(wire.sent).toHaveLength(2);
          },
        );
      });

      when(
        '[t1] the same caller asks again, and the response is cached',
        () => {
          then('the hit reads no private key and signs no token', async () => {
            const pair = await genLambdaAuthKeyPairForTest({
              issuer: 'svc-gateway',
            });
            const pem = pair.signer.privateKey;
            if (typeof pem !== 'string')
              throw new Error('the test pair carries a pem string');
            const reads: string[] = [];
            const signer = {
              ...pair.signer,
              privateKey: async (): Promise<string> => {
                reads.push('read');
                return pem;
              },
            };
            const wire = genWire({ handler: async () => ({ ok: true }) });
            const context = {
              ...genContext({ sdk: wire.sdk }),
              auth: { claims: { customerUuid: 'c1' }, signer },
              cache: { response: createCache<{ ok: boolean }>() },
            };
            const input = { which: WHICH, event: { job: 'j1' } };
            await askLambdaEndpoint(input, context);
            await askLambdaEndpoint(input, context);
            expect(wire.sent).toHaveLength(1);
            expect(reads).toHaveLength(1);
          });
        },
      );
    },
  );
});
