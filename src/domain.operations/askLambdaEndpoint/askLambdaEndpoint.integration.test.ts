/**
 * .what = real integration tests for askLambdaEndpoint
 * .why = verifies lambda invocation against real AWS infrastructure
 *
 * .prereq
 *   - rhx keyrack unlock --owner ehmpath --env test
 *   - svc-prep-getEventEcho lambda deployed (see provision/aws.infra/account=demo/)
 */

import { genContextLogTrail } from 'sdk-logs';
import { createCache } from 'simple-in-memory-cache';
import { getError, given, then, useThen, when } from 'test-fns';

import { LambdaEndpointError } from '@/src/domain.objects/LambdaEndpointError';

import { askLambdaEndpoint } from './askLambdaEndpoint';
import { asCacheWithoutSet } from './cache/asCacheWithoutSet';

/**
 * .what = generates test log context
 * .why = provides valid ContextLogTrail for tests
 */
const genTestLog = (trail?: { exid: string; stack?: string[] }) =>
  genContextLogTrail({
    trail: trail ? { exid: trail.exid, stack: trail.stack ?? [] } : null,
    env: null,
  });

describe('askLambdaEndpoint', () => {
  given('[case1] svc-prep-getEventEcho lambda exists', () => {
    when('[t0] invoked with message and trail', () => {
      const response = useThen('invocation succeeds', async () =>
        askLambdaEndpoint<
          { message: string },
          {
            echo: { message: string; trail: { exid: string | null } };
            meta: { invokedAt: string; functionName: string };
          }
        >(
          {
            which: { service: 'svc', function: 'getEventEcho' },
            event: { message: 'hello' },
          },
          {
            ...genTestLog({ exid: 'exid:integration-test' }),
            env: { access: 'prep', region: 'us-east-1' },
          },
        ),
      );

      then('it echoes the message', () => {
        expect(response.echo.message).toBe('hello');
      });

      then('it echoes the trail exid', () => {
        expect(response.echo.trail.exid).toBe('exid:integration-test');
      });

      then('it returns function metadata', () => {
        expect(response.meta.functionName).toBe('svc-prep-getEventEcho');
        expect(response.meta.invokedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      });

      then('response matches snapshot', () => {
        expect({
          echo: response.echo,
          meta: {
            functionName: response.meta.functionName,
            invokedAtPresent: !!response.meta.invokedAt,
          },
        }).toMatchSnapshot();
      });
    });

    when('[t1] invoked without trail', () => {
      const response = useThen('invocation succeeds', async () =>
        askLambdaEndpoint<
          { message: string },
          {
            echo: { message: string; trail: { exid: string | null } };
            meta: { invokedAt: string; functionName: string };
          }
        >(
          {
            which: { service: 'svc', function: 'getEventEcho' },
            event: { message: 'no trail' },
          },
          {
            ...genTestLog(),
            env: { access: 'prep', region: 'us-east-1' },
          },
        ),
      );

      then('it echoes the message', () => {
        expect(response.echo.message).toBe('no trail');
      });

      then('trail exid is injected by askLambdaEndpoint', () => {
        // askLambdaEndpoint generates an exid and injects it
        expect(response.echo.trail.exid).toMatch(/^exid:/);
      });
    });
  });

  given('[case2] lambda does not exist', () => {
    when('[t0] invoked', () => {
      // extract error properties in callback (useThen proxy loses Error prototype)
      const errorDetails = useThen('invocation fails', async () => {
        const caught = await getError(async () =>
          askLambdaEndpoint<{ message: string }, unknown>(
            {
              which: {
                service: 'svc-nonexistent',
                function: 'notReal',
              },
              event: { message: 'hello' },
            },
            {
              ...genTestLog(),
              env: { access: 'prep', region: 'us-east-1' },
            },
          ),
        );
        return {
          isLambdaEndpointError: caught instanceof LambdaEndpointError,
          name: caught instanceof Error ? caught.name : undefined,
          message: caught instanceof Error ? caught.message : undefined,
          metadata:
            caught instanceof LambdaEndpointError ? caught.metadata : undefined,
        };
      });

      then('error is LambdaEndpointError', () => {
        expect(errorDetails.isLambdaEndpointError).toBe(true);
        expect(errorDetails.name).toBe('LambdaEndpointError');
      });

      then('error message indicates function not found', () => {
        expect(errorDetails.message).toContain('svc-nonexistent-prep-notReal');
      });

      then('error matches snapshot', () => {
        expect({
          name: errorDetails.name,
          messageContains: errorDetails.message?.includes('not found')
            ? 'not found'
            : errorDetails.message?.includes('invoke')
              ? 'invocation error'
              : 'other',
          hasMetadata: !!errorDetails.metadata,
        }).toMatchSnapshot();
      });
    });
  });

  given(
    '[case3] a response cache the owner writes, over the real lambda',
    () => {
      type AskedEcho = {
        echo: { message: string; trail: { exid: string } };
        meta: { functionName: string; invokedAt: string };
      };
      when(
        '[t0] the cache is read-only and the key is absent, asked twice',
        () => {
          const asked = useThen('both asks answer from the peer', async () => {
            const cacheInner = createCache<AskedEcho>();
            const context = {
              ...genTestLog(),
              env: { access: 'prep' as const, region: 'us-east-1' },
              cache: { response: asCacheWithoutSet(cacheInner) },
            };
            const input = {
              which: { service: 'svc', function: 'getEventEcho' },
              event: { message: 'read-only' },
            };
            const first = await askLambdaEndpoint<
              { message: string },
              AskedEcho
            >(input, context);
            const second = await askLambdaEndpoint<
              { message: string },
              AskedEcho
            >(input, context);
            return { first, second, keys: cacheInner.keys() };
          });

          then('each ask returns the answer of the real peer', () => {
            expect(asked.first.echo.message).toBe('read-only');
            expect(asked.second.echo.message).toBe('read-only');
            // the masks hide the per-ask fields, so two real sends are proven by the exids that differ
            expect(asked.first.echo.trail.exid).not.toEqual(
              asked.second.echo.trail.exid,
            );
            // the trail exid and the invoke time differ per ask, so they are masked and the rest of the answer is pinned whole
            const asMasked = (answer: typeof asked.first) => ({
              ...answer,
              echo: { ...answer.echo, trail: { exid: '[masked]' } },
              meta: { ...answer.meta, invokedAt: '[masked]' },
            });
            expect({
              first: asMasked(asked.first),
              second: asMasked(asked.second),
              keys: asked.keys,
            }).toMatchSnapshot();
          });

          then('the owned cache is never written', () => {
            expect(asked.keys).toEqual([]);
          });
        },
      );
    },
  );
});
