import { createSigningKeyPair } from 'simple-jwt-auth';

import type {
  LambdaAuthSigner,
  LambdaAuthTrustEntry,
} from '@/src/domain.objects/LambdaAuthContext';

/**
 * .what = generates a throwaway es256 key pair for a test
 * .why = a test that builds its own endpoint gives `entry` to the endpoint's `trust` and
 *        `signer` to the caller's `context.auth`, so no deployed secret is involved
 *
 * .note = a fresh pair per call; a second pair is a signer the first pair's endpoint does not
 *         trust, which is how a test drives the `forged` refusal
 */
export const genLambdaAuthKeyPairForTest = async (input: {
  issuer: string;
  kid?: string;
}): Promise<{ signer: LambdaAuthSigner; entry: LambdaAuthTrustEntry }> => {
  const kid = input.kid ?? `${input.issuer}.test`;
  const pair = await createSigningKeyPair('ES256');
  return {
    signer: { issuer: input.issuer, kid, privateKey: pair.privateKey },
    entry: { issuer: input.issuer, kid, key: pair.publicKey },
  };
};
