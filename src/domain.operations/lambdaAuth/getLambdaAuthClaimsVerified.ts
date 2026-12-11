import { type IsoTimeStamp, now } from 'iso-time';
import {
  getSignedClaims,
  getUnauthedHeaderClaims,
  type MinimalTokenClaims,
} from 'simple-jwt-auth';

import type { LambdaAuthEndpoint } from '@/src/domain.objects/LambdaAuthContext';
import { LambdaAuthRefusedError } from '@/src/domain.objects/LambdaAuthRefusedError';

import { asIsoTimeStampOfNumericDate } from './asIsoTimeStampOfNumericDate';
import { asJwtIssuerUnverified } from './asJwtIssuerUnverified';
import { asLambdaAuthClaimsIssues } from './asLambdaAuthClaimsIssues';
import { asLambdaAuthEcho } from './asLambdaAuthEcho';
import { asNumericDate } from './asNumericDate';
import type { genLambdaAuthTrustReader } from './genLambdaAuthTrustReader';
import {
  getLambdaAuthTimeVerdict,
  LAMBDA_AUTH_SKEW,
  LAMBDA_AUTH_SKEW_SECONDS,
} from './getLambdaAuthTimeVerdict';
import { getOneTrustKeyMatched } from './getOneTrustKeyMatched';
import { isLambdaAuthTokenFault } from './isLambdaAuthTokenFault';
import { isLambdaAuthWindowDeclared } from './isLambdaAuthWindowDeclared';

type SignedClaims = MinimalTokenClaims & { iat?: number; caller?: unknown };

/**
 * .what = runs a read, and answers null where the read throws a fault of the token
 * .why = a token fault reads as null, and any other throw surfaces as the endpoint's own
 *        malfunction (`isLambdaAuthTokenFault` names the allowlist). one wrapper keeps both reads
 *        to the one rule
 */
const getOrNullOnTokenFault = <T>(input: { run: () => T }): T | null => {
  try {
    return input.run();
  } catch (error) {
    if (isLambdaAuthTokenFault({ error })) return null;
    throw error;
  }
};

const HINT_OF_MALFORMED =
  'the auth token is not a jwt. askLambdaEndpoint mints a jwt when given a signer; a hand-built frame must carry one';

/**
 * .what = reads the jwt header and body without trust, or says the token is no jwt
 * .why = the issuer and the key id pick the key to verify against, so they are read before the
 *        signature can be checked. no value read here is trusted, and none is returned as claims
 *
 * .note = a token fault reads as null; any other throw surfaces as the endpoint's own malfunction
 */
const getOneUnverifiedOrNull = (input: {
  token: string;
}): {
  header: { alg?: string; kid?: string };
  issuer: string | null;
} | null => {
  if (input.token.split('.').length !== 3) return null;
  return getOrNullOnTokenFault({
    run: () => ({
      header: getUnauthedHeaderClaims({ token: input.token }),
      issuer: asJwtIssuerUnverified({ token: input.token }),
    }),
  });
};

/**
 * .what = the signed claims of a token, or null where the signature fails
 * .why = a signature that does not verify is the caller's fault and reads as `forged`. a throw from
 *        the verifier itself is the endpoint's fault, and must stay a malfunction
 */
const getOneSignedOrNull = (input: {
  token: string;
  publicKey: string;
}): SignedClaims | null =>
  getOrNullOnTokenFault({ run: () => getSignedClaims<SignedClaims>(input) });

/**
 * .what = verifies a token against the trust list, and returns the claims it carries
 * .why = the endpoint reads its caller from signed claims, never from the body. the order of
 *        checks puts the cheapest refusal first and the claims schema last
 *
 * | # | check | refusal |
 * |---|-------|---------|
 * | 1 | a token is present | absent |
 * | 2 | it is a jwt | malformed |
 * | 3 | `alg` is es256; an entry matches `(iss, kid)` | forged |
 * | 4 | the matched entry's key reads | malfunction |
 * | 5 | the signature verifies | forged |
 * | 6 | `aud` is this function's name | audience |
 * | 7 | the time window, with a skew | expired, early |
 * | 8 | the claims fit the endpoint's schema | claims |
 *
 * .note = `simple-jwt-auth` verifies with whatever asymmetric `alg` the header names, so the
 *         sdk pins es256 first: the token never chooses its own algorithm
 */
export const getLambdaAuthClaimsVerified = async <TClaims>(input: {
  token: string | null;
  auth: Pick<LambdaAuthEndpoint<unknown, TClaims>, 'trust' | 'claims'>;
  trustReader: ReturnType<typeof genLambdaAuthTrustReader>;
  functionName: string;
  isContempCaller: boolean;
  now?: IsoTimeStamp;
}): Promise<TClaims> => {
  const nowSeconds = asNumericDate(input.now ?? now());

  // 1. a token is present
  if (input.token === null)
    throw new LambdaAuthRefusedError({
      reason: 'absent',
      hint: 'this endpoint declares auth, and the request carried no token. invoke through askLambdaEndpoint with context.auth = { claims, signer }',
      metadata: {
        issuers: Array.from(input.auth.trust, (entry) => entry.issuer),
        dialect: input.isContempCaller ? 'contemp' : 'ancient',
      },
    });

  // 2. it is a jwt
  const unverified = getOneUnverifiedOrNull({ token: input.token });
  if (!unverified)
    throw new LambdaAuthRefusedError({
      reason: 'malformed',
      hint: HINT_OF_MALFORMED,
      metadata: { tokenLength: input.token.length },
    });

  // 3. the algorithm is pinned, and an entry matches the issuer and the key id
  const entryMatched = getOneTrustKeyMatched({
    entries: input.auth.trust,
    issuer: unverified.issuer,
    kid: unverified.header.kid ?? null,
  });
  if (unverified.header.alg !== 'ES256' || !entryMatched)
    throw new LambdaAuthRefusedError({
      reason: 'forged',
      hint: 'no trusted key matches this token. the token must name an issuer and a kid this endpoint trusts, signed with es256',
      metadata: {
        issuer: asLambdaAuthEcho({ value: unverified.issuer }),
        kid: asLambdaAuthEcho({ value: unverified.header.kid ?? null }),
        tokenLength: input.token.length,
      },
    });

  // 4. the matched entry's key reads; an unreadable key is the endpoint's malfunction, and it
  //    fails only the tokens that name that entry
  const entry = await input.trustReader.getOneKey({ entry: entryMatched });

  // 5. the signature verifies
  const signed = getOneSignedOrNull({
    token: input.token,
    publicKey: entry.publicKey,
  });
  if (!signed)
    throw new LambdaAuthRefusedError({
      reason: 'forged',
      hint: `the signature does not verify against the key ${entry.kid}. the signer's private key must pair with the public key this endpoint trusts`,
      metadata: {
        issuer: entry.issuer,
        kid: entry.kid,
        tokenLength: input.token.length,
      },
    });

  // 6. the audience is this function
  if (signed.aud !== input.functionName)
    throw new LambdaAuthRefusedError({
      reason: 'audience',
      hint: `the token was minted for ${signed.aud}. a token is minted for one function; send it only to the function it names. a name that differs by alias or stage names another function`,
      metadata: {
        issuer: entry.issuer,
        audienceExpected: input.functionName,
        audienceFound: signed.aud,
      },
    });

  // 7. the time window, with a skew on each edge. a token with no usable window is refused first,
  //    since a comparison against a non-number never reads as expired
  if (!isLambdaAuthWindowDeclared({ exp: signed.exp, nbf: signed.nbf }))
    throw new LambdaAuthRefusedError({
      reason: 'malformed',
      hint: 'the token declares no usable exp or nbf. askLambdaEndpoint mints both as numeric dates; a hand-built token must carry them',
      metadata: { issuer: entry.issuer, tokenLength: input.token.length },
    });
  const timeVerdict = getLambdaAuthTimeVerdict({
    nowSeconds,
    exp: signed.exp,
    nbf: signed.nbf ?? null,
  });
  if (timeVerdict?.kind === 'expired')
    throw new LambdaAuthRefusedError({
      reason: 'expired',
      hint: `the token expired ${timeVerdict.secondsAgo}s ago, past the ${LAMBDA_AUTH_SKEW_SECONDS}s skew. mint a fresh token per invoke; askLambdaEndpoint does so when given a signer`,
      metadata: {
        issuer: entry.issuer,
        expiredAt: asIsoTimeStampOfNumericDate(signed.exp),
        skew: LAMBDA_AUTH_SKEW,
      },
    });
  if (timeVerdict?.kind === 'early')
    throw new LambdaAuthRefusedError({
      reason: 'early',
      hint: `the token is not valid until ${timeVerdict.secondsAhead}s from now, past the ${LAMBDA_AUTH_SKEW_SECONDS}s skew. the signer's clock runs ahead of this endpoint's; check the signer's time sync. the token is not at fault, and a re-mint on a fixed clock passes`,
      metadata: {
        issuer: entry.issuer,
        validFrom: asIsoTimeStampOfNumericDate(timeVerdict.nbf),
        skew: LAMBDA_AUTH_SKEW,
      },
    });

  // 8. the claims fit the endpoint's schema
  const parsed = input.auth.claims.safeParse(signed.caller);
  if (parsed.success) return parsed.data;
  const issues = asLambdaAuthClaimsIssues({ issues: parsed.error.issues });
  throw new LambdaAuthRefusedError({
    reason: 'claims',
    hint: `the token verified, but its claims do not fit this endpoint's claims schema. align the signer's claims with the schema at ${issues[0]?.path ?? 'claims'}`,
    metadata: { issuer: entry.issuer, issues },
  });
};
