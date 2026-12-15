import type { SimpleCache } from 'with-simple-cache';

import { cacheSetNoop } from './cacheSetNoop';

/**
 * .what = disables set functionality on a cache
 * .why = enables read-only cache access when service owns the data
 *
 * .note = use this when
 *   - a lambda service owns the cached data
 *   - you want to read from cache to avoid calls
 *   - but the service manages cache writes
 * .note = this is the one sanctioned read-only form. a hand-built cache whose `set` drops
 *         the value fails on a miss: with-simple-cache re-reads after its set, and throws on an empty read
 * .note = a read-only cache skips the env switch for reads (`CACHE_BYPASS_GET`, `CACHE_BYPASS`),
 *         since the wrapper replaces its whole default `bypass` when one is supplied
 * .note = apply this last: the mark is the identity of `set`, so decorate the inner cache first
 *         (metrics, key prefix, serde) and pass the result in. a cache decorated after the mark
 *         has a real `set` again, and fails on a miss like a hand-built one
 * .note = `get` is carried explicitly, since a spread copies own members only and a class-instance
 *         cache keeps `get` on its prototype
 */
export const asCacheWithoutSet = <T>(cache: SimpleCache<T>): SimpleCache<T> =>
  // why-types-lack: a `SimpleCache` is a union of the sync and the async shape, and which one a
  //   given cache is cannot be known at runtime, so a rebuilt `get` types as the union of both returns
  // correct-type: the sync or the async `SimpleCache`, whichever `cache` was; the bound `get` and the
  //   no-op `set` keep its shape
  // removal: drop this cast if with-simple-cache narrows `SimpleCache` to one member per cache
  ({
    ...cache,
    get: cache.get.bind(cache),
    set: cacheSetNoop,
  }) as SimpleCache<T>;
