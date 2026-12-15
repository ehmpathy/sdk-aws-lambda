import { createCache } from 'simple-in-memory-cache';
import { given, then, when } from 'test-fns';

import { asCacheWithoutSet } from './asCacheWithoutSet';
import { isCacheWithoutSet } from './isCacheWithoutSet';

/**
 * .what = a cache whose `get` and `set` live on its prototype, as a class-instance cache keeps them
 * .why = a spread copies own members only, so this shape proves `get` is carried explicitly
 * .note = deliberate mutation: a cache is mutable by contract, and `entries` is private to one
 *         instance that one test owns
 */
class CacheOfClass {
  private readonly entries: Record<string, string> = {};
  public get(key: string): string | undefined {
    return this.entries[key];
  }
  public set(key: string, value: string | undefined): void {
    // an absent value clears the key, as the cache contract reads it
    if (value === undefined) {
      delete this.entries[key];
      return;
    }
    this.entries[key] = value;
  }
}

describe('asCacheWithoutSet', () => {
  given('[case1] a plain in-memory cache with a value', () => {
    const cacheInner = createCache<string>();
    cacheInner.set('spot', 'pipeline');

    when('[t0] made read-only', () => {
      const cache = asCacheWithoutSet(cacheInner);

      then('it reads the value', async () => {
        expect(await cache.get('spot')).toEqual('pipeline');
      });

      then('a set writes naught', async () => {
        await cache.set('other', 'trestles');
        expect(cacheInner.get('other')).toBeUndefined();
      });

      then('it is recognized as read-only', () => {
        expect(isCacheWithoutSet({ cache })).toEqual(true);
      });

      then('a spread of it is recognized as read-only', () => {
        const cacheWider = { ...cache, uri: () => 'x' };
        expect(isCacheWithoutSet({ cache: cacheWider })).toEqual(true);
      });
    });
  });

  given('[case2] a cache that keeps get and set on its prototype', () => {
    const cacheInner = new CacheOfClass();
    cacheInner.set('spot', 'pipeline');

    when('[t0] made read-only', () => {
      const cache = asCacheWithoutSet(cacheInner);

      then('it still reads the value', async () => {
        expect(await cache.get('spot')).toEqual('pipeline');
      });

      then('a set writes naught', async () => {
        await cache.set('other', 'trestles');
        expect(cacheInner.get('other')).toBeUndefined();
      });
    });
  });

  given('[case3] a writable cache', () => {
    const cache = createCache<string>();

    when('[t0] checked', () => {
      then('it is not recognized as read-only', () => {
        expect(isCacheWithoutSet({ cache })).toEqual(false);
      });
    });
  });
});
