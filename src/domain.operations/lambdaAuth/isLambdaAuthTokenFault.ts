import { JwtVerificationError, SimpleJwtAuthError } from 'simple-jwt-auth';

/**
 * .what = the code prefixes node uses for a rejection from its crypto layer
 * .why = a coded error from elsewhere in node (`ERR_INVALID_ARG_TYPE`) is a defect of the verifier,
 *        and never the token's own bytes
 */
const CODE_PREFIXES_OF_CRYPTO: string[] = ['ERR_OSSL', 'ERR_CRYPTO'];

/**
 * .what = whether an error says the TOKEN is at fault, and never the verifier
 * .why = the verify step turns a token fault into a caller refusal (`forged`, `malformed`). any
 *        other throw is the endpoint's own malfunction, so it must surface as one and never read
 *        as a caller's forged token (`rule.forbid.failhide`)
 *
 * .note = the allowlist, each member with its source:
 *         - `JwtVerificationError`: the library's verdict that a signature is wrong
 *         - `SimpleJwtAuthError`: the library's verdict that a token is not shaped as a jwt
 *         - `SyntaxError`: `JSON.parse` of a token body that is no json
 *         - a coded `ERR_OSSL` or `ERR_CRYPTO` error from node's crypto: the trust key was proven parseable when the
 *           reader first read it, so a crypto rejection at verify names the token's own bytes,
 *           such as a signature of a wrong length
 *         the checks read `name` and `code`, never a realm-bound class, since a test runner
 *         crosses a vm realm
 */
export const isLambdaAuthTokenFault = (input: { error: unknown }): boolean => {
  const { error } = input;
  if (error instanceof JwtVerificationError) return true;
  if (error instanceof SimpleJwtAuthError) return true;
  if (typeof error !== 'object' || error === null) return false;
  if ('name' in error && error.name === 'SyntaxError') return true;
  if (!('code' in error) || typeof error.code !== 'string') return false;
  const code: string = error.code;
  return CODE_PREFIXES_OF_CRYPTO.some((prefix) => code.startsWith(prefix));
};
