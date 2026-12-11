import { MalfunctionError } from 'helpful-errors';
import { getError, given, then, useBeforeAll, useThen, when } from 'test-fns';
import { z } from 'zod';

import { LambdaAuthRefusedError } from '@/src/domain.objects/LambdaAuthRefusedError';
import { asLambdaAuthToken } from '@/src/domain.operations/lambdaAuth/asLambdaAuthToken';
import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';

import { genLambdaAuthVerifyMiddleware } from './genLambdaAuthVerifyMiddleware';

const FUNCTION_NAME = 'svc-jobs-prod-getJob';
const CUSTOMER_UUID = 'a81e6c04-7f2d-4b93-8e15-c0d97a3b6e28';

/**
 * .what = a log that records each warn, for the context
 * .note = deliberate mutation in a `const` box — the calls land from inside the middleware
 */
const genLogFake = (): {
  log: { warn: (message: string, metadata?: unknown) => void };
  warned: { message: string; metadata: unknown }[];
} => {
  const warned: { message: string; metadata: unknown }[] = [];
  return {
    warned,
    log: {
      warn: (message, metadata) => {
        warned.push({ message, metadata });
      },
    },
  };
};

/**
 * .what = runs the middleware's `before` on a request that carries the token, as middy does
 * .as = middy's request type demands fields this middleware never reads; it reads `context` alone
 */
const runBefore = async (input: {
  token: string | null;
  log: { warn: (message: string, metadata?: unknown) => void };
  before: (request: never) => Promise<void>;
}): Promise<{ context: Record<string, unknown> }> => {
  const request = {
    event: {},
    context: {
      functionName: FUNCTION_NAME,
      log: input.log,
      isContempCaller: true,
      authToken: input.token,
    } as Record<string, unknown>,
    internal: {},
  };
  await input.before(request as never);
  return request;
};

describe('genLambdaAuthVerifyMiddleware', () => {
  given('[case1] a verify step over a trusted key pair', () => {
    const scene = useBeforeAll(async () => {
      const pair = await genLambdaAuthKeyPairForTest({
        issuer: 'svc-gateway',
        kid: 'svc-gateway.2026-12',
      });
      const { before } = genLambdaAuthVerifyMiddleware({
        auth: {
          trust: [pair.entry],
          claims: z.object({ as: z.string(), customerUuid: z.string() }),
        },
      });
      return { pair, before: before as (request: never) => Promise<void> };
    });

    when(
      '[t0] a token signed by a stranger arrives, with a log present',
      () => {
        const { log, warned } = genLogFake();
        const outcome = useThen('the step runs', async () => {
          const stranger = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-12',
          });
          const token = await asLambdaAuthToken({
            claims: { as: 'customer', customerUuid: CUSTOMER_UUID },
            signer: stranger.signer,
            audience: FUNCTION_NAME,
          });
          const error = await getError(
            runBefore({ token, log, before: scene.before }),
          );
          return { token, error };
        });

        then('it throws the refusal', () => {
          expect(outcome.error).toBeInstanceOf(LambdaAuthRefusedError);
          expect((outcome.error as LambdaAuthRefusedError).reason).toEqual(
            'forged',
          );
        });

        then('one warn line names the reason, the issuer, and the kid', () => {
          expect(warned).toHaveLength(1);
          expect(warned[0]).toMatchObject({
            message: 'lambda.auth.refused',
            metadata: {
              reason: 'forged',
              issuer: 'svc-gateway',
              kid: 'svc-gateway.2026-12',
            },
          });
        });

        then(
          'the log line carries no token, no hint, and no claimed uuid',
          () => {
            const line = JSON.stringify(warned);
            expect(line).not.toContain(outcome.token);
            expect(line).not.toContain('hint');
            expect(line).not.toContain(CUSTOMER_UUID);
          },
        );

        then('the warn line, as an operator reads it', () => {
          expect(warned[0]).toMatchObject({
            message: 'lambda.auth.refused',
            metadata: { reason: 'forged' },
          });

          // the token length varies with the claims, so it is masked
          const masked = JSON.parse(
            JSON.stringify(warned).replace(
              /"tokenLength":\d+/g,
              '"tokenLength":"<masked>"',
            ),
          );
          expect(masked).toMatchSnapshot();
        });
      },
    );

    when(
      '[t2] a stranger token is refused, and the request is read after',
      () => {
        const { log } = genLogFake();
        const outcome = useThen('the step runs', async () => {
          const stranger = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-12',
          });
          const token = await asLambdaAuthToken({
            claims: { as: 'customer', customerUuid: CUSTOMER_UUID },
            signer: stranger.signer,
            audience: FUNCTION_NAME,
          });
          const request = {
            event: {},
            context: {
              functionName: FUNCTION_NAME,
              log,
              isContempCaller: true,
              authToken: token,
            } as Record<string, unknown>,
            internal: {},
          };
          const error = await getError(scene.before(request as never));
          return { request, error };
        });

        then('the refusal is thrown', () => {
          expect(outcome.error).toBeInstanceOf(LambdaAuthRefusedError);
        });

        then(
          'the raw token is gone from the context, never left behind',
          () => {
            expect(outcome.request.context.authToken).toBeNull();
            expect(JSON.stringify(outcome.request.context)).not.toContain(
              'eyJ',
            );
          },
        );
      },
    );

    when('[t3] the trail middleware has not run', () => {
      const outcome = useThen('the step runs', async () => {
        const request = {
          event: {},
          context: { functionName: FUNCTION_NAME } as Record<string, unknown>,
          internal: {},
        };
        const error = await getError(scene.before(request as never));
        return { error };
      });

      then(
        'it is the chain malfunction that names the absent step, and never an absent-token refusal',
        () => {
          expect(outcome.error).toBeInstanceOf(MalfunctionError);
          expect(outcome.error.message).toContain(
            'lambda auth verify ran before the trail middleware',
          );
          expect((outcome.error as MalfunctionError).metadata).toMatchObject({
            middleware: 'genLambdaAuthVerifyMiddleware',
          });
        },
      );
    });

    when('[t1] a valid token arrives', () => {
      const { log, warned } = genLogFake();
      const outcome = useThen('the step runs', async () => {
        const token = await asLambdaAuthToken({
          claims: { as: 'customer', customerUuid: CUSTOMER_UUID },
          signer: scene.pair.signer,
          audience: FUNCTION_NAME,
        });
        return runBefore({ token, log, before: scene.before });
      });

      then('the verified claims land on the context', () => {
        expect(outcome.context.auth).toEqual({
          claims: { as: 'customer', customerUuid: CUSTOMER_UUID },
        });
      });

      then('the raw token is cleared, and no warn line is written', () => {
        expect(outcome.context.authToken).toBeNull();
        expect(warned).toEqual([]);
      });
    });
  });
});
