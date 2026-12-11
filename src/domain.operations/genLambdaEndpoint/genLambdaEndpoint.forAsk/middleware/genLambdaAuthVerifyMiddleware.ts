import type middy from '@middy/core';
import { MalfunctionError } from 'helpful-errors';

import type { LambdaAuthEndpoint } from '@/src/domain.objects/LambdaAuthContext';
import { LambdaAuthRefusedError } from '@/src/domain.objects/LambdaAuthRefusedError';
import {
  asContextTrailed,
  type ContextTrailed,
} from '@/src/domain.operations/genLambdaEndpoint/middleware/asContextTrailed';
import { assertLambdaAuthTrustDeclared } from '@/src/domain.operations/lambdaAuth/assertLambdaAuthTrustDeclared';
import { genLambdaAuthTrustReader } from '@/src/domain.operations/lambdaAuth/genLambdaAuthTrustReader';
import { getLambdaAuthClaimsVerified } from '@/src/domain.operations/lambdaAuth/getLambdaAuthClaimsVerified';
import { logLambdaAuthRefusal } from '@/src/domain.operations/lambdaAuth/logLambdaAuthRefusal';

/**
 * .what = middleware that verifies the auth token before any input validation
 * .why = the endpoint reads its caller from signed claims, so no path reaches `invoke` unverified.
 *        it sits after the trail middleware, which unwrapped the token off the frame
 *
 * .note = the raw token is cleared from the context before it is verified, so no path, a refusal
 *         included, leaves a live bearer token on the request. on success it writes
 *         `context.auth = { claims }`. on a refusal it logs one warn line on the endpoint's trail,
 *         never the token, then throws
 */
export const genLambdaAuthVerifyMiddleware = (input: {
  auth: Pick<LambdaAuthEndpoint<unknown, unknown>, 'trust' | 'claims'>;
}): {
  before: middy.MiddlewareFn<any, any>;
} => {
  // a list that can verify no caller fails the cold start, never the first request
  assertLambdaAuthTrustDeclared({ trust: input.auth.trust });

  // one reader per endpoint, so each key is fetched once per container
  const trustReader = genLambdaAuthTrustReader({ trust: input.auth.trust });

  const before: middy.MiddlewareFn<any, any> = async (request) => {
    const { log, authToken, isContempCaller } = asContextTrailed({
      context: request.context,
    });

    // the trail middleware writes both fields, so an absent field means this ran ahead of it. that is
    // the chain's malfunction, and never a caller who sent no token
    if (authToken === undefined || isContempCaller === undefined)
      return MalfunctionError.throw(
        'lambda auth verify ran before the trail middleware wrote the frame',
        {
          middleware: 'genLambdaAuthVerifyMiddleware',
          expected:
            'genTrailMiddleware earlier in the chain, which writes authToken and isContempCaller',
        },
      );

    /**
     * .what = writes a partial patch onto `request.context`
     * .why = middy's request is the only channel a middleware has to hand a value onward
     * .note = DELIBERATE MUTATION — `request` is middy's only channel to hand a value onward
     * .as = middy types `request.context` as aws's `Context`, which declares neither key; this sdk
     *       writes both, and `ContextTrailed` names them
     * .removal = removable when middy's `Request` carries a context type a middleware can extend
     */
    const setContext = (patch: Partial<ContextTrailed>): void => {
      request.context = {
        ...request.context,
        ...patch,
      } as typeof request.context & ContextTrailed;
    };

    // clear the token first: it is read once, here, and a refusal below must not leave it behind
    setContext({ authToken: null });

    const claims = await getLambdaAuthClaimsVerified({
      token: authToken,
      auth: input.auth,
      trustReader,
      functionName: request.context.functionName,
      isContempCaller,
    }).catch((error: unknown) => {
      if (error instanceof LambdaAuthRefusedError)
        logLambdaAuthRefusal({ log, refusal: error });
      throw error;
    });

    setContext({ auth: { claims } });
  };

  return { before };
};
