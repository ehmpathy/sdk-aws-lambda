/**
 * .what = acceptance tests of the response cache road of askLambdaEndpoint, through the public entry
 * .why = the 0.8.2 regression (a read-only cache threw on a miss) passed every `src` gate, so only a
 *        test through the package surface guards its class. the peer is an injected sdk, which is
 *        dependency injection, not a mock of a module, so no deployed lambda is needed (the extant
 *        `local.codegen*` and `local.introspection` acceptance tests inject a fake sdk the same way)
 */
import type { LambdaClient } from '@aws-sdk/client-lambda';
import { genContextLogTrail } from 'sdk-logs';
import { createCache } from 'simple-in-memory-cache';
import { getError, given, then, when } from 'test-fns';
import type { SimpleCache } from 'with-simple-cache';

import {
  asCacheWithoutSet,
  askLambdaEndpoint,
  asLambdaEndpoint,
  getAskLambdaCacheKey,
} from '../src/index';

type Storage = ReturnType<typeof createCache<unknown>>;

/**
 * .what = a peer that answers every send with one fixed answer, and records each send
 * .why = counts how often the peer is asked, with no network
 * .note = deliberate mutation: `sends` is a spy local to one call of this fake and read by the test that made it
 */
const genPeer = (
  input: { mode?: 'answers' | 'refuses' | 'down' } = {},
): { sdkLambda: LambdaClient; sends: unknown[] } => {
  const sends: unknown[] = [];
  const sdk = {
    send: async (command: unknown) => {
      sends.push(command);
      if (input.mode === 'down') throw new Error('connection refused');
      if (input.mode === 'refuses')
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

const ASK = {
  which: { service: 'svc-surf', function: 'getSpot' },
  event: { spot: 'pipeline' },
};

/**
 * .what = asks the peer once, through the given response cache
 */
const askOnce = async (input: {
  sdkLambda: LambdaClient;
  response: SimpleCache<unknown>;
  passThrough?: boolean;
}): Promise<unknown> =>
  askLambdaEndpoint<{ spot: string }, unknown>(
    input.passThrough
      ? { ...ASK, refusal: { as: 'ConstraintError' as const } }
      : ASK,
    {
      ...genContextLogTrail({ trail: null, env: null }),
      env: { access: 'test' },
      aws: { lambda: { sdk: input.sdkLambda } },
      cache: { response: input.response },
    },
  );

/**
 * .what = an async cache over a sync one, the shape of a service like s3, dynamo, or redis
 */
const asAsyncCache = (
  storage: ReturnType<typeof createCache<unknown>>,
): SimpleCache<unknown> => ({
  get: async (key: string) => storage.get(key),
  set: async (key: string, value: unknown) => storage.set(key, value),
});

/**
 * .what = the whole render of an error: every enumerable field, plus the class, name, and message
 * .why = a spread omits what an error keeps on its prototype, so each is set by hand. a new
 *        enumerable field then surfaces in a snapshot diff
 */
const asErrorRender = (error: Error): Record<string, unknown> => ({
  ...error,
  class: error.constructor.name,
  name: error.name,
  message: error.message,
});

/**
 * .what = the render of an error from a send, with the trail exid masked wherever it appears
 * .why = each ask mints a fresh exid uuid, so the render would differ per run; the rest is pinned whole
 */
const asErrorRenderOfSend = (error: Error): unknown =>
  JSON.parse(
    JSON.stringify(asErrorRender(error)).replace(
      /exid:[0-9a-f-]{36}/g,
      'exid:[masked]',
    ),
  );

describe('askLambdaEndpoint response cache', () => {
  given('[case1] a read-only cache of a sync storage the owner writes', () => {
    when('[t0] the owner writes the key, then a read-only ask follows', () => {
      then(
        'the answer comes from the cache: the owner write made the one send, the read-only ask made none',
        async () => {
          const { sdkLambda, sends } = genPeer();
          const storage = createCache<unknown>();
          // the owner writes through a writable cache of the same storage
          await askOnce({ sdkLambda, response: storage });
          const sendsAfterOwner = sends.length;
          expect(sendsAfterOwner).toEqual(1);
          const output = await askOnce({
            sdkLambda,
            response: asCacheWithoutSet(storage),
          });
          expect(output).toEqual({ spot: 'pipeline' });
          expect(sends).toHaveLength(1);
          expect({
            output,
            sendsAfterOwner,
            sendsAfterReadOnly: sends.length,
            keys: storage.keys(),
          }).toMatchSnapshot();
        },
      );
    });

    when('[t1] the key is absent, asked twice', () => {
      then(
        'each ask answers from the peer, and the storage is never written',
        async () => {
          const { sdkLambda, sends } = genPeer();
          const storage = createCache<unknown>();
          const response = asCacheWithoutSet(storage);
          const first = await askOnce({ sdkLambda, response });
          const second = await askOnce({ sdkLambda, response });
          expect(first).toEqual({ spot: 'pipeline' });
          expect(second).toEqual({ spot: 'pipeline' });
          expect(sends).toHaveLength(2);
          expect(storage.keys()).toEqual([]);
          expect({
            first,
            second,
            sends: sends.length,
            keys: storage.keys(),
          }).toMatchSnapshot();
        },
      );
    });
  });

  given(
    '[case2] a read-only cache of an async storage the owner writes',
    () => {
      when(
        '[t0] the owner writes the key, then a read-only ask follows',
        () => {
          then(
            'the answer comes from the cache: the owner write made the one send, the read-only ask made none',
            async () => {
              const { sdkLambda, sends } = genPeer();
              const storage = createCache<unknown>();
              await askOnce({ sdkLambda, response: asAsyncCache(storage) });
              const sendsAfterOwner = sends.length;
              expect(sendsAfterOwner).toEqual(1);
              const output = await askOnce({
                sdkLambda,
                response: asCacheWithoutSet(asAsyncCache(storage)),
              });
              expect(output).toEqual({ spot: 'pipeline' });
              expect(sends).toHaveLength(1);
              expect({
                output,
                sendsAfterOwner,
                sendsAfterReadOnly: sends.length,
                keys: storage.keys(),
              }).toMatchSnapshot();
            },
          );
        },
      );

      when('[t1] the key is absent', () => {
        then(
          'the answer comes from the peer, and the storage is never written',
          async () => {
            const { sdkLambda, sends } = genPeer();
            const storage = createCache<unknown>();
            const output = await askOnce({
              sdkLambda,
              response: asCacheWithoutSet(asAsyncCache(storage)),
            });
            expect(output).toEqual({ spot: 'pipeline' });
            expect(sends).toHaveLength(1);
            expect(storage.keys()).toEqual([]);
            expect({
              output,
              sends: sends.length,
              keys: storage.keys(),
            }).toMatchSnapshot();
          },
        );
      });
    },
  );

  given('[case3] a hand-built cache whose set drops the value', () => {
    when('[t0] the key is absent', () => {
      then(
        'the ask fails loud, and the peer answer is lost: the forbidden form',
        async () => {
          const { sdkLambda, sends } = genPeer();
          const error = await getError(
            askOnce({
              sdkLambda,
              response: { get: () => undefined, set: () => {} },
            }),
          );
          // the whole render a consumer meets, so a reword or a new field from the upstream shows as a snapshot diff
          expect(asErrorRender(error)).toMatchSnapshot();
          expect(error.constructor.name).toEqual('UnexpectedCodePathError');
          expect(sends).toHaveLength(1);
        },
      );
    });
  });

  given(
    '[case4] a read-only cache that a caller decorates after the mark',
    () => {
      when('[t0] the key is absent', () => {
        then(
          'the mark is lost, and the ask fails with the same render as a hand-built cache',
          async () => {
            const { sdkLambda, sends } = genPeer();
            const readOnly = asCacheWithoutSet(createCache<unknown>());
            // decorate after the mark: the wrapper is a new function, so the identity mark is gone
            const decorated: SimpleCache<unknown> = {
              get: readOnly.get,
              set: (key: string, value: unknown) => readOnly.set(key, value),
            };
            const error = await getError(
              askOnce({ sdkLambda, response: decorated }),
            );
            // the whole render a consumer meets, so a reword or a new field from the upstream shows as a snapshot diff
            expect(asErrorRender(error)).toMatchSnapshot();
            expect(error.constructor.name).toEqual('UnexpectedCodePathError');
            expect(sends).toHaveLength(1);
          },
        );
      });
    },
  );

  given(
    '[case5] an owner that writes the key `getAskLambdaCacheKey` builds',
    () => {
      const KEY = getAskLambdaCacheKey({
        endpoint: asLambdaEndpoint({
          service: 'svc-surf',
          access: 'test',
          function: 'getSpot',
        }),
        event: ASK.event,
      });

      when('[t0] a default ask reads through a read-only cache', () => {
        then('the answer is the owner answer, with zero sends', async () => {
          const { sdkLambda, sends } = genPeer();
          const storage = createCache<unknown>();
          // the owner writes straight under the public key, with no ask of this sdk
          storage.set(KEY, { spot: 'from-owner' });
          const output = await askOnce({
            sdkLambda,
            response: asCacheWithoutSet(storage),
          });
          expect(output).toEqual({ spot: 'from-owner' });
          expect(sends).toHaveLength(0);
          expect({
            output,
            sends: sends.length,
            keys: storage.keys(),
          }).toMatchSnapshot();
        });
      });

      when(
        '[t1] a pass-through ask (`refusal: ConstraintError`) reads the same key',
        () => {
          then(
            'pins a known gap (F8): the key carries a refusal suffix, so the owner answer is missed and the peer is asked. flips red when the response cache reads the base key',
            async () => {
              const { sdkLambda, sends } = genPeer();
              const storage = createCache<unknown>();
              storage.set(KEY, { spot: 'from-owner' });
              const output = await askOnce({
                sdkLambda,
                response: asCacheWithoutSet(storage),
                passThrough: true,
              });
              expect(output).toEqual({ spot: 'pipeline' });
              expect(sends).toHaveLength(1);
              expect({
                output,
                // the owner answer sits in storage, unread: the gap is visible beside the peer answer
                ownerAnswerInStorage: storage.get(KEY),
                sends: sends.length,
                keys: storage.keys(),
              }).toMatchSnapshot();
            },
          );
        },
      );
    },
  );

  [
    { label: 'a writable cache', asResponse: (s: Storage) => s },
    {
      label: 'a read-only cache',
      asResponse: (s: Storage) => asCacheWithoutSet(s),
    },
  ].forEach((cacheCase, index) =>
    given(
      `[case${6 + index}] ${cacheCase.label}, and a peer that refuses or is down`,
      () => {
        when('[t0] the peer refuses, asked twice', () => {
          then(
            'each ask fails by the refusal, the peer is asked each time, and no key is written',
            async () => {
              const { sdkLambda, sends } = genPeer({ mode: 'refuses' });
              const storage = createCache<unknown>();
              const response = cacheCase.asResponse(storage);
              const errors = [
                await getError(askOnce({ sdkLambda, response })),
                await getError(askOnce({ sdkLambda, response })),
              ];
              errors.forEach((error) =>
                expect(error.constructor.name).toEqual(
                  'LambdaEndpointRefusedError',
                ),
              );
              expect(sends).toHaveLength(2);
              expect(storage.keys()).toEqual([]);
              expect({
                errors: errors.map(asErrorRenderOfSend),
                sends: sends.length,
                keys: storage.keys(),
              }).toMatchSnapshot();
            },
          );
        });

        when('[t1] the peer is down, asked twice', () => {
          then(
            'each ask fails by the peer fault, the peer is asked each time, and no key is written',
            async () => {
              const { sdkLambda, sends } = genPeer({ mode: 'down' });
              const storage = createCache<unknown>();
              const response = cacheCase.asResponse(storage);
              const errors = [
                await getError(askOnce({ sdkLambda, response })),
                await getError(askOnce({ sdkLambda, response })),
              ];
              errors.forEach((error) =>
                expect(error.constructor.name).toEqual('LambdaEndpointError'),
              );
              expect(sends).toHaveLength(2);
              expect(storage.keys()).toEqual([]);
              expect({
                errors: errors.map(asErrorRenderOfSend),
                sends: sends.length,
                keys: storage.keys(),
              }).toMatchSnapshot();
            },
          );
        });
      },
    ),
  );
});
