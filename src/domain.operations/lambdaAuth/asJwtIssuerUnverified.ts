/**
 * .what = reads the `iss` claim off a jwt body, without trust, or null where the body names none
 * .why = the issuer picks the trust entry to verify against, so it is read before the signature can
 *        be checked. the value is a lookup key only, and never a claim the endpoint acts on
 *
 * .note = a body that is no json, or no json object, throws a `SyntaxError`, which the caller reads
 *         as a token fault: the token is no jwt
 */
export const asJwtIssuerUnverified = (input: {
  token: string;
}): string | null => {
  const part = input.token.split('.')[1] ?? '';
  const body: unknown = JSON.parse(Buffer.from(part, 'base64url').toString());
  if (typeof body !== 'object' || body === null)
    throw new SyntaxError('a jwt body is a json object');
  return 'iss' in body && typeof body.iss === 'string' ? body.iss : null;
};
