import {
  addDuration,
  type IsoDurationWords,
  type IsoTimeStamp,
  now,
} from 'iso-time';
import { createSecureDistributedAuthToken } from 'simple-jwt-auth';

import type { LambdaAuthSigner } from '@/src/domain.objects/LambdaAuthContext';

import { asNumericDate } from './asNumericDate';
import { getOnePrivateKeyOfSigner } from './getOnePrivateKeyOfSigner';

/**
 * .what = the life of a token
 * .why = one token per invoke, bound to one function; a retry mints anew, so the life
 *        needs to cover one call and its clock drift only
 */
const LAMBDA_AUTH_TOKEN_LIFE: IsoDurationWords = 'PT1M';

/**
 * .what = mints a signed auth token for one invoke of one function
 * .why = the audience is the exact slug the invoke targets, so a captured token works
 *        at no other function. the signature is es256, which the endpoint pins
 *
 * .note = the caller's claims sit under a `caller` key, apart from the registered ones the sdk owns
 */
export const asLambdaAuthToken = async (input: {
  claims: object;
  signer: LambdaAuthSigner;
  audience: string;
  now?: IsoTimeStamp;
}): Promise<string> => {
  const privateKey = await getOnePrivateKeyOfSigner({ signer: input.signer });
  const issuedAt = input.now ?? now();

  return createSecureDistributedAuthToken({
    headerClaims: { alg: 'ES256', typ: 'JWT', kid: input.signer.kid },
    claims: {
      iss: input.signer.issuer,
      sub: input.signer.issuer,
      aud: input.audience,
      iat: asNumericDate(issuedAt),
      nbf: asNumericDate(issuedAt),
      exp: asNumericDate(addDuration(issuedAt, LAMBDA_AUTH_TOKEN_LIFE)),
      caller: input.claims,
    },
    privateKey,
  });
};
