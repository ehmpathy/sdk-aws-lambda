import type middy from '@middy/core';
import { MalfunctionError } from 'helpful-errors';

import type { LambdaAuthEndpoint } from '@/src/domain.objects/LambdaAuthContext';
import { LambdaAuthRefusedError } from '@/src/domain.objects/LambdaAuthRefusedError';
import { asContextTrailed } from '@/src/domain.operations/genLambdaEndpoint/middleware/asContextTrailed';
import { logLambdaAuthRefusal } from '@/src/domain.operations/lambdaAuth/logLambdaAuthRefusal';

import { isAskEventEnvelope } from './isAskEventEnvelope';

/**
 * .what = middleware that refuses a body the signed claims contradict
 * .why = the body cannot outvote the signature. it runs after input validation, since `covers`
 *        reads the validated payload, and after the verify middleware, which wrote the claims
 */
export const genLambdaAuthCoversMiddleware = (input: {
  auth: Pick<LambdaAuthEndpoint<any, any>, 'covers'>;
}): {
  before: middy.MiddlewareFn<any, any>;
} => {
  const before: middy.MiddlewareFn<any, any> = async (request) => {
    const { log, auth } = asContextTrailed({ context: request.context });

    // the verify middleware wrote the claims, or the chain threw; an absent claim is a defect here
    if (!auth)
      return MalfunctionError.throw(
        'lambda auth covers ran before the auth verify middleware wrote the claims',
        {
          middleware: 'genLambdaAuthCoversMiddleware',
          expected:
            'genLambdaAuthVerifyMiddleware earlier in the chain, which writes context.auth',
        },
      );

    // validation writes the envelope; a raw body here means this ran ahead of it
    if (!isAskEventEnvelope({ event: request.event }))
      return MalfunctionError.throw(
        'lambda auth covers ran before the validation middleware wrote the envelope',
        {
          middleware: 'genLambdaAuthCoversMiddleware',
          expected:
            'genZodEventValidationMiddleware earlier in the chain, which writes event.payload',
        },
      );

    // only the boolean `true` covers: an async `covers` returns a promise, and a loose one may return
    // a truthy string or object, and none of those may read as a body the claims agree with
    const isCovered: unknown = input.auth.covers({
      payload: request.event.payload,
      claims: auth.claims,
    });
    if (isCovered === true) return;

    const refusal = new LambdaAuthRefusedError({
      reason: 'contradicted',
      hint: 'the body names a caller the auth context contradicts. build the body from the same lookup that built the claims, or drop it from the body and read the caller from context.auth',
    });
    logLambdaAuthRefusal({ log, refusal });
    throw refusal;
  };

  return { before };
};
