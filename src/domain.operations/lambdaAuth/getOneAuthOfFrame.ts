import type { LambdaAuthSigner } from '@/src/domain.objects/LambdaAuthContext';

import { asLambdaAuthToken } from './asLambdaAuthToken';

/**
 * .what = mints the `auth` slot a frame carries, or null where the caller declared no signer
 * .why = both callers that frame a request (`askLambdaEndpoint.viaInvoke` and
 *        `runLambdaEndpoint.onReferenced`) mint one token per invoke, bound to the function the
 *        request targets. the audience differs by caller, so it is an input; the rest is one rule
 */
export const getOneAuthOfFrame = async (input: {
  auth: { claims: object; signer: LambdaAuthSigner } | null | undefined;
  audience: string;
}): Promise<{ token: string } | null> => {
  if (!input.auth) return null;
  const token = await asLambdaAuthToken({
    claims: input.auth.claims,
    signer: input.auth.signer,
    audience: input.audience,
  });
  return { token };
};
