import type { SimpleInMemoryCache } from 'simple-in-memory-cache';
import { type SimpleCache, withSimpleCacheAsync } from 'with-simple-cache';

import {
  executeLambdaInvocation,
  type InvocationContext,
  type InvocationInput,
} from '@/src/domain.operations/askLambdaEndpoint/invoke/executeLambdaInvocation';

import { isCacheWithoutSet } from './isCacheWithoutSet';

/**
 * .what = executor type for lambda invocation
 * .why = typed for cache wrapper composition
 */
type LambdaExecutor<TResponse> = (
  input: InvocationInput,
  context: InvocationContext,
) => Promise<TResponse>;

/**
 * .what = wraps executor with cache if caches provided
 * .why = extracts cache selection logic from orchestrator
 */
export const asCachedExecutor = <TResponse>(input: {
  response?: SimpleCache<TResponse>;
  dedupe?: SimpleInMemoryCache<TResponse>;
  getCacheKey: () => string;
}): LambdaExecutor<TResponse> => {
  // pin the response type, since the generic executor erases it through the wrapper's `Parameters<L>`
  const logic: LambdaExecutor<TResponse> = (
    invocationInput,
    invocationContext,
  ) => executeLambdaInvocation<TResponse>(invocationInput, invocationContext);

  // no cache provided, return unwrapped executor
  if (!input.response) return logic;

  // a read-only cache never takes a write; the wrapper must return the answer before its set and re-read
  const bypass = isCacheWithoutSet({ cache: input.response })
    ? { set: () => true }
    : undefined;

  // one registration of the guarantees: the two branches differ only in the shape of `cache`
  const cache = input.dedupe
    ? { output: input.response, deduplication: input.dedupe }
    : input.response;
  return withSimpleCacheAsync(logic, {
    cache,
    serialize: { key: input.getCacheKey },
    bypass,
  });
};
