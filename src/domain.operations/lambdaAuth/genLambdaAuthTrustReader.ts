import { MalfunctionError } from 'helpful-errors';
import { createCache } from 'simple-in-memory-cache';
import { withSimpleCacheAsync } from 'with-simple-cache';

import type { LambdaAuthTrustEntry } from '@/src/domain.objects/LambdaAuthContext';

import { createPublicKey } from 'node:crypto';
import { asTrustEntryCacheKey } from './asTrustEntryCacheKey';

/**
 * .what = reads one trust entry's public key, and proves the crypto can parse it
 * .why = a key that cannot be read or parsed is the endpoint's fault, so it fails closed as a
 *        malfunction at first read; a later throw then belongs to the token
 */
const getOneKeyOfEntry = async (input: {
  entry: LambdaAuthTrustEntry;
}): Promise<string> => {
  const { entry } = input;
  const key =
    typeof entry.key === 'string'
      ? entry.key
      : await entry.key().catch((error: unknown) =>
          MalfunctionError.throw('auth trust key unreadable', {
            issuer: entry.issuer,
            kid: entry.kid,
            cause: error instanceof Error ? error : new Error(String(error)),
            hint: 'the endpoint cannot verify, so it does not serve. set the public key where the trust entry reads it, then retry; a failed read is never cached',
          }),
        );

  // prove the crypto parses it, so a bad key never reads as a forged token
  try {
    createPublicKey(key);
  } catch (error) {
    // no instanceof guard: an error from node's crypto crosses a vm realm in a test runner
    return MalfunctionError.throw('auth trust key unparseable', {
      issuer: entry.issuer,
      kid: entry.kid,
      cause: error instanceof Error ? error : new Error(String(error)),
      hint: 'the trust entry must name an es256 public key, as pem',
    });
  }
  return key;
};

/**
 * .what = reads one trust entry's key on demand, once per container
 * .why = a key is fetched once, not per call. a failed read throws before the cache sets, so it
 *        is never cached and a fix lands on the next call
 *
 * .note = the verifier reads only the entry a token names, so an unreadable key fails the tokens
 *         that need it, and no other: a trust entry shipped ahead of its key rotates with no outage
 * .note = the cache is built per reader, so one endpoint's keys never reach another's. the
 *         cache never expires: a rotated key lands by a new trust entry, never by a timer
 */
export const genLambdaAuthTrustReader = (input: {
  trust: LambdaAuthTrustEntry[];
}): {
  getOneKey: (readInput: {
    entry: LambdaAuthTrustEntry;
  }) => Promise<{ issuer: string; kid: string; publicKey: string }>;
} => {
  const getOneKeyCached = withSimpleCacheAsync(getOneKeyOfEntry, {
    cache: createCache<string>({ expiration: null }),
    serialize: { key: asTrustEntryCacheKey },
  });

  /**
   * .what = reads one entry's key, shaped as the verifier matches it
   * .why = the verifier matches a token on `(issuer, kid)`, so each key travels with that pair
   */
  const getOneTrustKeyResolved = async (resolveInput: {
    entry: LambdaAuthTrustEntry;
  }): Promise<{ issuer: string; kid: string; publicKey: string }> => ({
    issuer: resolveInput.entry.issuer,
    kid: resolveInput.entry.kid,
    publicKey: await getOneKeyCached({ entry: resolveInput.entry }),
  });

  return { getOneKey: getOneTrustKeyResolved };
};
