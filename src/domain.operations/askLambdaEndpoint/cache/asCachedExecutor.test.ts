import type { LambdaClient } from '@aws-sdk/client-lambda';
import { ConstraintError } from 'helpful-errors';
import { createCache } from 'simple-in-memory-cache';
import { getError, given, then, when } from 'test-fns';

import { LambdaEndpointError } from '@/src/domain.objects/LambdaEndpointError';
import { LambdaEndpointRefusedError } from '@/src/domain.objects/LambdaEndpointRefusedError';
import { asLambdaEndpoint } from '@/src/domain.operations/asLambdaEndpoint/asLambdaEndpoint';

import { asCachedExecutor } from './asCachedExecutor';
import { asCacheWithoutSet } from './asCacheWithoutSet';

type PeerStep = 'answers' | 'refuses' | 'throws';

/**
 * .what = a plain in-memory peer that follows a list of steps, one per send, after a short wait
 * .why = injected via context.sdkLambda, so no module mock of the aws sdk is needed. the wait keeps
 *        the first ask in flight while a second one starts, as two concurrent asks would. the last
 *        step repeats once the list runs out
 * .note = deliberate mutation: `sends` is a spy that records each send, local to one call of
 *         this fake and read only by the test that made it
 */
const genPeer = (input: {
  steps: PeerStep[];
}): { sdkLambda: LambdaClient; sends: unknown[] } => {
  const sends: unknown[] = [];
  const sdk = {
    send: async (command: unknown) => {
      const step = input.steps[Math.min(sends.length, input.steps.length - 1)];
      sends.push(command);
      await new Promise((wake) => setTimeout(wake, 50));
      if (step === 'throws') throw new Error('connection refused');
      if (step === 'refuses')
        return {
          StatusCode: 200,
          Payload: Buffer.from(
            JSON.stringify({
              error: {
                _serde: 'LambdaEndpointError::contemp@v1',
                class: 'ConstraintError',
                message: 'mavericks is closed today',
              },
            }),
          ),
        };
      return {
        StatusCode: 200,
        Payload: Buffer.from(JSON.stringify({ spot: 'pipeline' })),
      };
    },
  };
  // the fake implements only the `send` the invoke road calls
  return { sdkLambda: sdk as unknown as LambdaClient, sends };
};

const INVOCATION_INPUT = {
  endpoint: asLambdaEndpoint({
    service: 'svc-surf',
    access: 'test',
    function: 'getSpot',
  }),
  payload: { spot: 'pipeline' },
  exid: 'exid-test',
  refusal: { as: 'LambdaEndpointRefusedError' as const },
};

const getCacheKey = (): string => 'key-getSpot-pipeline';

/**
 * .what = the whole render of an error: every enumerable field, plus the class, name, and message
 * .why = a spread omits what an error keeps on its prototype (the name of a `ConstraintError`, the
 *        message), so each is set by hand, and every render has one shape. a new enumerable field
 *        then surfaces in a snapshot diff
 */
const asErrorRender = (error: Error): Record<string, unknown> => ({
  ...error,
  class: error.constructor.name,
  name: error.name,
  message: error.message,
});

describe('asCachedExecutor', () => {
  given('[case1] no response cache', () => {
    when('[t0] two asks run one after the other', () => {
      then('each ask sends', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const execute = asCachedExecutor<unknown>({ getCacheKey });
        await execute(INVOCATION_INPUT, { sdkLambda, log: null });
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'pipeline' });
        expect(sends).toHaveLength(2);
      });
    });
  });

  given('[case2] a dedupe cache with no response cache', () => {
    when('[t0] two asks run one after the other', () => {
      then('the dedupe is dropped, and each ask sends', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const execute = asCachedExecutor<unknown>({
          dedupe: createCache<unknown>(),
          getCacheKey,
        });
        await execute(INVOCATION_INPUT, { sdkLambda, log: null });
        await execute(INVOCATION_INPUT, { sdkLambda, log: null });
        expect(sends).toHaveLength(2);
      });
    });
  });

  given('[case3] a writable response cache', () => {
    when('[t0] a miss, then the same ask again', () => {
      then('the first sends and writes; the second is a hit', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const response = createCache<unknown>();
        const execute = asCachedExecutor<unknown>({ response, getCacheKey });
        const first = await execute(INVOCATION_INPUT, { sdkLambda, log: null });
        expect(first).toEqual({ spot: 'pipeline' });
        expect(response.get(getCacheKey())).toEqual({ spot: 'pipeline' });
        const second = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(second).toEqual({ spot: 'pipeline' });
        expect(sends).toHaveLength(1);
      });
    });

    when(
      '[t1] two concurrent asks of one key, with one supplied dedupe',
      () => {
        then('one send; both receive the answer', async () => {
          const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
          const response = createCache<unknown>();
          const dedupe = createCache<unknown>();
          const executeA = asCachedExecutor<unknown>({
            response,
            dedupe,
            getCacheKey,
          });
          const executeB = asCachedExecutor<unknown>({
            response,
            dedupe,
            getCacheKey,
          });
          const outputs = await Promise.all([
            executeA(INVOCATION_INPUT, { sdkLambda, log: null }),
            executeB(INVOCATION_INPUT, { sdkLambda, log: null }),
          ]);
          expect(outputs).toEqual([{ spot: 'pipeline' }, { spot: 'pipeline' }]);
          expect(sends).toHaveLength(1);
        });
      },
    );

    when('[t2] two concurrent asks of one key, with no dedupe supplied', () => {
      then(
        'each ask builds its own dedupe, so two sends; both receive the answer',
        async () => {
          const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
          const response = createCache<unknown>();
          const executeA = asCachedExecutor<unknown>({ response, getCacheKey });
          const executeB = asCachedExecutor<unknown>({ response, getCacheKey });
          const outputs = await Promise.all([
            executeA(INVOCATION_INPUT, { sdkLambda, log: null }),
            executeB(INVOCATION_INPUT, { sdkLambda, log: null }),
          ]);
          expect(outputs).toEqual([{ spot: 'pipeline' }, { spot: 'pipeline' }]);
          expect(sends).toHaveLength(2);
        },
      );
    });

    when('[t3] the peer refuses, then answers', () => {
      then(
        'the refusal is thrown and never cached; the next ask sends again',
        async () => {
          const { sdkLambda, sends } = genPeer({
            steps: ['refuses', 'answers'],
          });
          const response = createCache<unknown>();
          const execute = asCachedExecutor<unknown>({ response, getCacheKey });
          const error = await getError(
            execute(INVOCATION_INPUT, { sdkLambda, log: null }),
          );
          expect(error).toBeInstanceOf(LambdaEndpointRefusedError);
          expect(response.get(getCacheKey())).toBeUndefined();
          const output = await execute(INVOCATION_INPUT, {
            sdkLambda,
            log: null,
          });
          expect(output).toEqual({ spot: 'pipeline' });
          expect(sends).toHaveLength(2);
        },
      );
    });

    when('[t4] the peer is down, then answers', () => {
      then('the throw is never cached; the next ask sends again', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['throws', 'answers'] });
        const response = createCache<unknown>();
        const execute = asCachedExecutor<unknown>({ response, getCacheKey });
        const error = await getError(
          execute(INVOCATION_INPUT, { sdkLambda, log: null }),
        );
        expect(error).toBeInstanceOf(LambdaEndpointError);
        expect(response.get(getCacheKey())).toBeUndefined();
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'pipeline' });
        expect(sends).toHaveLength(2);
      });
    });

    when(
      '[t5] two concurrent asks of one refused key, with one supplied dedupe',
      () => {
        then(
          'one send; both asks receive the refusal; the next ask sends again',
          async () => {
            const { sdkLambda, sends } = genPeer({
              steps: ['refuses', 'answers'],
            });
            const response = createCache<unknown>();
            const dedupe = createCache<unknown>();
            const executeA = asCachedExecutor<unknown>({
              response,
              dedupe,
              getCacheKey,
            });
            const executeB = asCachedExecutor<unknown>({
              response,
              dedupe,
              getCacheKey,
            });
            const errors = await Promise.all([
              getError(executeA(INVOCATION_INPUT, { sdkLambda, log: null })),
              getError(executeB(INVOCATION_INPUT, { sdkLambda, log: null })),
            ]);
            expect(errors[0]).toBeInstanceOf(LambdaEndpointRefusedError);
            expect(errors[1]).toBeInstanceOf(LambdaEndpointRefusedError);
            expect(sends).toHaveLength(1);
            const output = await executeA(INVOCATION_INPUT, {
              sdkLambda,
              log: null,
            });
            expect(output).toEqual({ spot: 'pipeline' });
            expect(sends).toHaveLength(2);
          },
        );
      },
    );

    when(
      '[t6] two concurrent asks of one down-peer key, with no dedupe supplied',
      () => {
        then(
          'two sends; each ask receives the throw; naught is written',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['throws'] });
            const response = createCache<unknown>();
            const executeA = asCachedExecutor<unknown>({
              response,
              getCacheKey,
            });
            const executeB = asCachedExecutor<unknown>({
              response,
              getCacheKey,
            });
            const errors = await Promise.all([
              getError(executeA(INVOCATION_INPUT, { sdkLambda, log: null })),
              getError(executeB(INVOCATION_INPUT, { sdkLambda, log: null })),
            ]);
            expect(errors[0]).toBeInstanceOf(LambdaEndpointError);
            expect(errors[1]).toBeInstanceOf(LambdaEndpointError);
            expect(sends).toHaveLength(2);
            expect(response.get(getCacheKey())).toBeUndefined();
          },
        );
      },
    );

    when('[t7] the peer refuses, under the default refusal opt', () => {
      then('the render of the failure is pinned', async () => {
        const execute = asCachedExecutor<unknown>({
          response: createCache<unknown>(),
          getCacheKey,
        });
        const { sdkLambda } = genPeer({ steps: ['refuses'] });
        const error = await getError(
          execute(INVOCATION_INPUT, { sdkLambda, log: null }),
        );
        expect(error).toBeInstanceOf(LambdaEndpointRefusedError);
        // every enumerable field is pinned beside the class, name, and message, so a new field surfaces
        expect(asErrorRender(error)).toMatchSnapshot();
      });
    });

    when('[t8] the peer refuses, under the ConstraintError refusal opt', () => {
      then('the render of the failure is pinned', async () => {
        const execute = asCachedExecutor<unknown>({
          response: createCache<unknown>(),
          getCacheKey,
        });
        const { sdkLambda } = genPeer({ steps: ['refuses'] });
        const error = await getError(
          execute(
            {
              ...INVOCATION_INPUT,
              refusal: { as: 'ConstraintError' as const },
            },
            { sdkLambda, log: null },
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(asErrorRender(error)).toMatchSnapshot();
      });
    });

    when('[t9] the peer is down', () => {
      then('the render of the failure is pinned', async () => {
        const execute = asCachedExecutor<unknown>({
          response: createCache<unknown>(),
          getCacheKey,
        });
        const { sdkLambda } = genPeer({ steps: ['throws'] });
        const error = await getError(
          execute(INVOCATION_INPUT, { sdkLambda, log: null }),
        );
        expect(error).toBeInstanceOf(LambdaEndpointError);
        expect(asErrorRender(error)).toMatchSnapshot();
      });
    });
  });

  given('[case4] a read-only response cache the owner writes', () => {
    when('[t0] the key is present', () => {
      then('the answer comes from the cache; zero sends', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const cacheInner = createCache<unknown>();
        cacheInner.set(getCacheKey(), { spot: 'from-owner' });
        const execute = asCachedExecutor<unknown>({
          response: asCacheWithoutSet(cacheInner),
          getCacheKey,
        });
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'from-owner' });
        expect(sends).toHaveLength(0);
      });
    });

    when('[t1] the key is absent', () => {
      then('the peer answer is returned, and naught is written', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const cacheInner = createCache<unknown>();
        const execute = asCachedExecutor<unknown>({
          response: asCacheWithoutSet(cacheInner),
          getCacheKey,
        });
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'pipeline' });
        expect(sends).toHaveLength(1);
        expect(cacheInner.get(getCacheKey())).toBeUndefined();
      });
    });

    when('[t2] the key is absent, and a dedupe cache is supplied', () => {
      then('the peer answer is returned, and naught is written', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const cacheInner = createCache<unknown>();
        const execute = asCachedExecutor<unknown>({
          response: asCacheWithoutSet(cacheInner),
          dedupe: createCache<unknown>(),
          getCacheKey,
        });
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'pipeline' });
        expect(sends).toHaveLength(1);
        expect(cacheInner.get(getCacheKey())).toBeUndefined();
      });
    });

    when(
      '[t3] two concurrent asks of one absent key, with one supplied dedupe',
      () => {
        then(
          'one send; both receive the answer; naught is written',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
            const cacheInner = createCache<unknown>();
            const response = asCacheWithoutSet(cacheInner);
            const dedupe = createCache<unknown>();
            const executeA = asCachedExecutor<unknown>({
              response,
              dedupe,
              getCacheKey,
            });
            const executeB = asCachedExecutor<unknown>({
              response,
              dedupe,
              getCacheKey,
            });
            const outputs = await Promise.all([
              executeA(INVOCATION_INPUT, { sdkLambda, log: null }),
              executeB(INVOCATION_INPUT, { sdkLambda, log: null }),
            ]);
            expect(outputs).toEqual([
              { spot: 'pipeline' },
              { spot: 'pipeline' },
            ]);
            expect(sends).toHaveLength(1);
            expect(cacheInner.get(getCacheKey())).toBeUndefined();
          },
        );
      },
    );

    when(
      '[t4] two concurrent asks of one absent key, with no dedupe supplied',
      () => {
        then(
          'two sends; both receive the answer; naught is written',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
            const cacheInner = createCache<unknown>();
            const response = asCacheWithoutSet(cacheInner);
            const executeA = asCachedExecutor<unknown>({
              response,
              getCacheKey,
            });
            const executeB = asCachedExecutor<unknown>({
              response,
              getCacheKey,
            });
            const outputs = await Promise.all([
              executeA(INVOCATION_INPUT, { sdkLambda, log: null }),
              executeB(INVOCATION_INPUT, { sdkLambda, log: null }),
            ]);
            expect(outputs).toEqual([
              { spot: 'pipeline' },
              { spot: 'pipeline' },
            ]);
            expect(sends).toHaveLength(2);
            expect(cacheInner.get(getCacheKey())).toBeUndefined();
          },
        );
      },
    );

    when('[t5] the peer refuses', () => {
      then('the refusal is thrown; naught is written', async () => {
        const { sdkLambda } = genPeer({ steps: ['refuses'] });
        const cacheInner = createCache<unknown>();
        const execute = asCachedExecutor<unknown>({
          response: asCacheWithoutSet(cacheInner),
          getCacheKey,
        });
        const error = await getError(
          execute(INVOCATION_INPUT, { sdkLambda, log: null }),
        );
        expect(error).toBeInstanceOf(LambdaEndpointRefusedError);
        expect(cacheInner.get(getCacheKey())).toBeUndefined();
      });
    });

    when('[t6] the peer is down, then answers', () => {
      then('the throw is never cached; the next ask sends again', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['throws', 'answers'] });
        const cacheInner = createCache<unknown>();
        const execute = asCachedExecutor<unknown>({
          response: asCacheWithoutSet(cacheInner),
          getCacheKey,
        });
        const error = await getError(
          execute(INVOCATION_INPUT, { sdkLambda, log: null }),
        );
        expect(error).toBeInstanceOf(LambdaEndpointError);
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'pipeline' });
        expect(sends).toHaveLength(2);
        expect(cacheInner.get(getCacheKey())).toBeUndefined();
      });
    });

    when(
      '[t7] the cache is spread into a wider cache, then the key is absent',
      () => {
        then(
          'it stays read-only: the answer is returned, and naught is written',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
            const cacheInner = createCache<unknown>();
            const response = {
              ...asCacheWithoutSet(cacheInner),
              uri: (key: string) => `memory://${key}`,
            };
            const execute = asCachedExecutor<unknown>({
              response,
              getCacheKey,
            });
            const output = await execute(INVOCATION_INPUT, {
              sdkLambda,
              log: null,
            });
            expect(output).toEqual({ spot: 'pipeline' });
            expect(sends).toHaveLength(1);
            expect(cacheInner.get(getCacheKey())).toBeUndefined();
          },
        );
      },
    );

    when(
      '[t8] one supplied dedupe, a burst, a later ask, then the owner writes the key',
      () => {
        then(
          'the burst shares one send; the later ask sends again; after the owner write, no send',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
            const cacheInner = createCache<unknown>();
            const response = asCacheWithoutSet(cacheInner);
            const dedupe = createCache<unknown>();
            /**
             * .what = one executor per ask, over the shared response and dedupe caches
             * .why = each ask builds its own executor in prod, so the walk must as well
             */
            const genExecute = () =>
              asCachedExecutor<unknown>({ response, dedupe, getCacheKey });

            // two asks start together, before the owner has written the key
            await Promise.all([
              genExecute()(INVOCATION_INPUT, { sdkLambda, log: null }),
              genExecute()(INVOCATION_INPUT, { sdkLambda, log: null }),
            ]);
            expect(sends).toHaveLength(1);

            // the in-flight entry settled and the cache stayed empty, so a later ask sends again
            const later = await genExecute()(INVOCATION_INPUT, {
              sdkLambda,
              log: null,
            });
            expect(later).toEqual({ spot: 'pipeline' });
            expect(sends).toHaveLength(2);
            expect(cacheInner.get(getCacheKey())).toBeUndefined();

            // the owner writes the key by its own path, so the next ask reads it and sends naught
            cacheInner.set(getCacheKey(), { spot: 'from-owner' });
            const afterWrite = await genExecute()(INVOCATION_INPUT, {
              sdkLambda,
              log: null,
            });
            expect(afterWrite).toEqual({ spot: 'from-owner' });
            expect(sends).toHaveLength(2);
          },
        );
      },
    );
  });

  given('[case5] a hand-built cache whose set drops the value', () => {
    when('[t0] the key is absent', () => {
      then(
        'with-simple-cache fails loud, and the peer answer is lost: the forbidden form',
        async () => {
          const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
          const execute = asCachedExecutor<unknown>({
            response: { get: () => undefined, set: () => {} },
            getCacheKey,
          });
          const error = await getError(
            execute(INVOCATION_INPUT, { sdkLambda, log: null }),
          );
          // pins a known gap: the error is with-simple-cache's own, and it names no fix. the hint is
          // the dream `reseed.with-simple-cache-names-the-fix-on-a-dropped-set` (F3). when that lands
          // this goes red, and the edit is to the new message, never a weaker assert
          expect(error.constructor.name).toEqual('UnexpectedCodePathError');
          expect(error.message).toContain(
            'cache.get returned undefined immediately after cache.set',
          );
          expect(asErrorRender(error)).toMatchSnapshot();
          expect(sends).toHaveLength(1);
        },
      );
    });

    when('[t1] the key is present', () => {
      then('the answer comes from the cache; zero sends', async () => {
        const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
        const cacheInner = createCache<unknown>();
        cacheInner.set(getCacheKey(), { spot: 'from-owner' });
        const execute = asCachedExecutor<unknown>({
          response: { get: cacheInner.get, set: () => {} },
          getCacheKey,
        });
        const output = await execute(INVOCATION_INPUT, {
          sdkLambda,
          log: null,
        });
        expect(output).toEqual({ spot: 'from-owner' });
        expect(sends).toHaveLength(0);
      });
    });
  });

  given(
    '[case6] a read-only cache that a caller decorates after the mark',
    () => {
      when('[t0] the key is absent', () => {
        then(
          'the decorated set is a real set, so the mark is lost and the ask fails as a hand-built cache does',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
            const readOnly = asCacheWithoutSet(createCache<unknown>());
            // decorate after the mark: the wrapper is a new function, so the identity mark is gone
            const decorated = {
              get: readOnly.get,
              set: (key: string, value: unknown) => readOnly.set(key, value),
            };
            const execute = asCachedExecutor<unknown>({
              response: decorated,
              getCacheKey,
            });
            const error = await getError(
              execute(INVOCATION_INPUT, { sdkLambda, log: null }),
            );
            // pins a known gap: a decorated cache is unmarkable, so its cure is the decoration
            // order in the jsdoc of `asCacheWithoutSet` and the upstream reseed of the message (F3, F7)
            expect(error.constructor.name).toEqual('UnexpectedCodePathError');
            expect(asErrorRender(error)).toMatchSnapshot();
            expect(sends).toHaveLength(1);
          },
        );
      });
    },
  );

  // the two env switches with-simple-cache reads, each pinned alone: a writable cache obeys both,
  // and a read-only cache ignores both today (F4)
  ['CACHE_BYPASS_GET', 'CACHE_BYPASS'].forEach((envName, index) =>
    given(`[case${7 + index}] the env bypass switch ${envName} is on`, () => {
      /**
       * .what = runs one call with the env switch on, then restores it
       * .why = the switch is process-wide, so a test must leave it as it found it
       */
      const withEnvBypassOn = async <T>(run: () => Promise<T>): Promise<T> => {
        const before = process.env[envName];
        process.env[envName] = 'true';
        try {
          return await run();
        } finally {
          if (before === undefined) delete process.env[envName];
          if (before !== undefined) process.env[envName] = before;
        }
      };

      when('[t0] a writable cache contains the key (the control)', () => {
        then('the switch skips the read, and the peer is asked', async () => {
          const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
          const cacheInner = createCache<unknown>();
          cacheInner.set(getCacheKey(), { spot: 'from-owner' });
          const execute = asCachedExecutor<unknown>({
            response: cacheInner,
            getCacheKey,
          });
          const output = await withEnvBypassOn(async () =>
            execute(INVOCATION_INPUT, { sdkLambda, log: null }),
          );
          expect(output).toEqual({ spot: 'pipeline' });
          expect(sends).toHaveLength(1);
        });
      });

      when('[t1] a read-only cache contains the key', () => {
        then(
          'the switch is ignored today (F4): the owner answer returns, with zero sends. flips red when the upstream merge lands',
          async () => {
            const { sdkLambda, sends } = genPeer({ steps: ['answers'] });
            const cacheInner = createCache<unknown>();
            cacheInner.set(getCacheKey(), { spot: 'from-owner' });
            const execute = asCachedExecutor<unknown>({
              response: asCacheWithoutSet(cacheInner),
              getCacheKey,
            });
            const output = await withEnvBypassOn(async () =>
              execute(INVOCATION_INPUT, { sdkLambda, log: null }),
            );
            expect(output).toEqual({ spot: 'from-owner' });
            expect(sends).toHaveLength(0);
          },
        );
      });
    }),
  );
});
