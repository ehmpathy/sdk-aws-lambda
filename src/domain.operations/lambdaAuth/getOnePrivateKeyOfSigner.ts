import { MalfunctionError } from 'helpful-errors';

import type { LambdaAuthSigner } from '@/src/domain.objects/LambdaAuthContext';

/**
 * .what = reads a signer's private key, whether it is given as a string or as an async getter
 * .why = an unreadable key is the caller's malfunction, named by issuer and kid, so the mint reads
 *        as one narrative. the endpoint side owns the twin read, `getOneKeyOfEntry`
 */
export const getOnePrivateKeyOfSigner = async (input: {
  signer: LambdaAuthSigner;
}): Promise<string> => {
  const { signer } = input;
  if (typeof signer.privateKey !== 'function') return signer.privateKey;
  return signer.privateKey().catch((error: unknown) =>
    MalfunctionError.throw('auth signer key unreadable', {
      issuer: signer.issuer,
      kid: signer.kid,
      cause: error instanceof Error ? error : new Error(String(error)),
      hint: 'the caller cannot sign, so it does not call. set the private key where the signer reads it, then retry',
    }),
  );
};
