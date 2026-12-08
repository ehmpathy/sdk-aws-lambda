import { type IsoDurationWords, toMilliseconds } from 'iso-time';

/**
 * .what = the tolerance on `exp` and `nbf`
 * .why = clock drift between signer and endpoint only. a retry mints a fresh token, so the skew
 *        never has to carry a retry, and a wider skew only lengthens a leaked token's life
 */
export const LAMBDA_AUTH_SKEW: IsoDurationWords = 'PT5S';
export const LAMBDA_AUTH_SKEW_SECONDS: number =
  toMilliseconds(LAMBDA_AUTH_SKEW) / 1000;

/**
 * .what = where a token sits against its time window, with a skew on each edge
 * .why = one place owns the sign of each comparison, so the verify step reads `expired` or `early`
 *        and never re-derives the tolerance. the sign decides who is served
 *
 * .note = null where the token is inside its window. `nbf` is null for a token that declares none
 */
export const getLambdaAuthTimeVerdict = (input: {
  nowSeconds: number;
  exp: number;
  nbf: number | null;
}):
  | { kind: 'expired'; secondsAgo: number }
  | { kind: 'early'; secondsAhead: number; nbf: number }
  | null => {
  if (input.nowSeconds > input.exp + LAMBDA_AUTH_SKEW_SECONDS)
    return { kind: 'expired', secondsAgo: input.nowSeconds - input.exp };

  if (
    input.nbf !== null &&
    input.nowSeconds < input.nbf - LAMBDA_AUTH_SKEW_SECONDS
  )
    return {
      kind: 'early',
      secondsAhead: input.nbf - input.nowSeconds,
      nbf: input.nbf,
    };

  return null;
};
