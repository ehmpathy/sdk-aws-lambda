/**
 * .what = whether a token declares a usable time window: a finite `exp`, and an `nbf` that is
 *         absent or finite
 * .why = the window check compares against `exp`, and a comparison against a non-number is always
 *        false, so a token with no usable `exp` would read as never expired. the verify step refuses
 *        such a token before it compares
 */
export const isLambdaAuthWindowDeclared = (input: {
  exp: unknown;
  nbf: unknown;
}): boolean => {
  if (typeof input.exp !== 'number' || !Number.isFinite(input.exp))
    return false;
  if (input.nbf === null || input.nbf === undefined) return true;
  return typeof input.nbf === 'number' && Number.isFinite(input.nbf);
};
