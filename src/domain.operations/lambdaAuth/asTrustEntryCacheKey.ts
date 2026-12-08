import type { LambdaAuthTrustEntry } from '@/src/domain.objects/LambdaAuthContext';

/**
 * .what = the cache key of one trust entry: its `(issuer, kid)` pair
 * .why = a token matches a trust entry on that same pair, so the cache keeps one key per match.
 *        a newline joins them, since neither an issuer nor a kid contains one
 */
export const asTrustEntryCacheKey = (input: {
  entry: LambdaAuthTrustEntry;
}): string => `${input.entry.issuer}\n${input.entry.kid}`;
