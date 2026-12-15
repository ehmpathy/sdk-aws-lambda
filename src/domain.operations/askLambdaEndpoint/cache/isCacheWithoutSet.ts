import type { SimpleCache } from 'with-simple-cache';

import { cacheSetNoop } from './cacheSetNoop';

/**
 * .what = detects a cache that `asCacheWithoutSet` made read-only
 * .why = with-simple-cache re-reads a key after its set, and throws when the read is empty;
 *        a read-only cache must skip the set, which the wrapper only does when told to
 *
 * .note = the mark is the identity of `set`, so it survives a spread (`{ ...cache, uri }`),
 *         which copies the reference
 */
export const isCacheWithoutSet = <T>(input: {
  cache: SimpleCache<T>;
}): boolean => input.cache.set === cacheSetNoop;
