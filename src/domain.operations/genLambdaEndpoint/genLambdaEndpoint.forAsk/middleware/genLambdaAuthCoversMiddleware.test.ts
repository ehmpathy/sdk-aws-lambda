import { MalfunctionError } from 'helpful-errors';
import { getError, given, then, useThen, when } from 'test-fns';

import { LambdaAuthRefusedError } from '@/src/domain.objects/LambdaAuthRefusedError';

import { genLambdaAuthCoversMiddleware } from './genLambdaAuthCoversMiddleware';

const SILENT_LOG = { warn: () => {} };

/**
 * .what = runs the middleware's `before` on a request, as middy does
 * .as = middy's request type demands fields this middleware never reads; it reads `event` and `context`
 */
const runBefore = async (input: {
  covers: (args: { payload: any; claims: any }) => boolean;
  event: unknown;
  auth: { claims: object } | null;
}): Promise<void> => {
  const { before } = genLambdaAuthCoversMiddleware({
    auth: { covers: input.covers },
  });
  const request = {
    event: input.event,
    context: {
      log: SILENT_LOG,
      ...(input.auth ? { auth: input.auth } : {}),
    },
    internal: {},
  };
  await (before as (request: never) => Promise<void>)(request as never);
};

describe('genLambdaAuthCoversMiddleware', () => {
  given('[case1] a verify step that wrote the claims', () => {
    when('[t0] the validated envelope is covered', () => {
      then('the request passes', async () => {
        await runBefore({
          covers: () => true,
          event: { payload: { job: 'j1' }, _: { raw: {} } },
          auth: { claims: { customerUuid: 'c1' } },
        });
      });
    });

    when('[t1] the validated envelope is contradicted', () => {
      const outcome = useThen('the step runs', async () => ({
        error: await getError(
          runBefore({
            covers: () => false,
            event: { payload: { job: 'j1' }, _: { raw: {} } },
            auth: { claims: { customerUuid: 'c1' } },
          }),
        ),
      }));

      then('it throws the contradicted refusal', () => {
        expect(outcome.error).toBeInstanceOf(LambdaAuthRefusedError);
        expect((outcome.error as LambdaAuthRefusedError).reason).toEqual(
          'contradicted',
        );
      });
    });

    when('[t1b] covers returns a truthy value that is not true', () => {
      const outcomeOfPromise = useThen('the step runs', async () => ({
        error: await getError(
          runBefore({
            // an async covers returns a promise, which is truthy
            covers: (async () => false) as never,
            event: { payload: { job: 'j1' }, _: { raw: {} } },
            auth: { claims: { customerUuid: 'c1' } },
          }),
        ),
      }));
      const outcomeOfString = useThen('the step runs', async () => ({
        error: await getError(
          runBefore({
            covers: (() => 'no') as never,
            event: { payload: { job: 'j1' }, _: { raw: {} } },
            auth: { claims: { customerUuid: 'c1' } },
          }),
        ),
      }));

      then('a promise is refused contradicted', () => {
        expect(outcomeOfPromise.error).toBeInstanceOf(LambdaAuthRefusedError);
        expect(
          (outcomeOfPromise.error as LambdaAuthRefusedError).reason,
        ).toEqual('contradicted');
      });

      then('a truthy string is refused contradicted', () => {
        expect(outcomeOfString.error).toBeInstanceOf(LambdaAuthRefusedError);
        expect(
          (outcomeOfString.error as LambdaAuthRefusedError).reason,
        ).toEqual('contradicted');
      });
    });

    when('[t2] the event is a raw body, as when validation has not run', () => {
      const outcome = useThen('the step runs', async () => ({
        error: await getError(
          runBefore({
            // a predicate that would pass, the footgun the guard exists for
            covers: () => true,
            event: { which: { job: { uuid: 'job-1' } } },
            auth: { claims: { customerUuid: 'c1' } },
          }),
        ),
      }));

      then('it is the chain malfunction, and the predicate never runs', () => {
        expect(outcome.error).toBeInstanceOf(MalfunctionError);
        expect(outcome.error.message).toContain(
          'lambda auth covers ran before the validation middleware',
        );
      });
    });
  });

  given('[case2] a request the verify step never reached', () => {
    when('[t0] no claims are on the context', () => {
      const outcome = useThen('the step runs', async () => ({
        error: await getError(
          runBefore({
            covers: () => true,
            event: { payload: {}, _: { raw: {} } },
            auth: null,
          }),
        ),
      }));

      then('it is the chain malfunction that names the absent step', () => {
        expect(outcome.error).toBeInstanceOf(MalfunctionError);
        expect((outcome.error as MalfunctionError).metadata).toMatchObject({
          middleware: 'genLambdaAuthCoversMiddleware',
        });
      });
    });
  });
});
