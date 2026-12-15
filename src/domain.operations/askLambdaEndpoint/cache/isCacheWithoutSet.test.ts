import { createCache } from 'simple-in-memory-cache';
import { given, then, when } from 'test-fns';

import { asCacheWithoutSet } from './asCacheWithoutSet';
import { isCacheWithoutSet } from './isCacheWithoutSet';

describe('isCacheWithoutSet', () => {
  given('[case1] a cache made read-only by asCacheWithoutSet', () => {
    const cache = asCacheWithoutSet(createCache<string>());

    when('[t0] checked', () => {
      then('it is recognized', () => {
        expect(isCacheWithoutSet({ cache })).toEqual(true);
      });
    });
  });

  given('[case2] a writable cache', () => {
    const cache = createCache<string>();

    when('[t0] checked', () => {
      then('it is not recognized', () => {
        expect(isCacheWithoutSet({ cache })).toEqual(false);
      });
    });
  });

  given('[case3] a hand-built cache whose set is a no-op of its own', () => {
    const cacheInner = createCache<string>();
    const cache = { get: cacheInner.get, set: () => {} };

    when('[t0] checked', () => {
      then('it is not recognized, since the mark is one set function', () => {
        expect(isCacheWithoutSet({ cache })).toEqual(false);
      });
    });
  });
});
