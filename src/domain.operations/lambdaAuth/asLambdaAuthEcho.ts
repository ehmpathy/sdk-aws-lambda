/**
 * .what = the longest an unverified token string runs when a refusal echoes it
 */
export const LAMBDA_AUTH_ECHO_LENGTH_MAX = 64;

/**
 * .what = bounds a string a caller chose before a refusal echoes it into a response or a log
 * .why = the issuer and key id of a forged token are read before any trust exists, so a caller sets
 *        their length. the echo names the claim, and the bound keeps it from being a payload
 */
export const asLambdaAuthEcho = (input: {
  value: string | null;
}): string | null => {
  if (input.value === null) return null;
  if (input.value.length <= LAMBDA_AUTH_ECHO_LENGTH_MAX) return input.value;
  return `${input.value.slice(0, LAMBDA_AUTH_ECHO_LENGTH_MAX)}…`;
};
