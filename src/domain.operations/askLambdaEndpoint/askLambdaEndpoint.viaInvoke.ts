import type { SimpleInMemoryCache } from 'simple-in-memory-cache';
import type { SimpleCache } from 'with-simple-cache';

import { genLambdaSdk } from '@/src/access/sdks/lambda/genLambdaSdk';
import type { ContextAwsLambdaCaller } from '@/src/domain.objects/ContextAwsLambdaCaller';
import type { LambdaEndpointDialect } from '@/src/domain.objects/LambdaEndpointDialect';
import type { LambdaEndpointRefusal } from '@/src/domain.objects/LambdaEndpointRefusal';
import { asLambdaEndpoint } from '@/src/domain.operations/asLambdaEndpoint/asLambdaEndpoint';
import { assertLambdaAuthFitsFrame } from '@/src/domain.operations/lambdaAuth/assertLambdaAuthFitsFrame';
import { getOneAuthOfFrame } from '@/src/domain.operations/lambdaAuth/getOneAuthOfFrame';
import { getOneTrailExid } from '@/src/domain.operations/lambdaEndpointWire/context/getOneTrailExid';

import { asAskLambdaCacheKeyOfRefusal } from './cache/asAskLambdaCacheKeyOfRefusal';
import { asCachedExecutor } from './cache/asCachedExecutor';
import { getAskLambdaCacheKey } from './cache/getAskLambdaCacheKey';
import { getAskLambdaCacheKeyEvent } from './cache/getAskLambdaCacheKeyEvent';
import type {
  InvocationContext,
  InvocationInput,
} from './invoke/executeLambdaInvocation';
import { asLambdaEndpointRefusal } from './serde/asLambdaEndpointRefusal';
import { getLambdaPayload } from './serde/getLambdaPayload';

/**
 * .what = invokes a lambda endpoint with trail propagation, over the aws lambda invoke api
 * .why = enables service-to-service calls with observability
 *
 * .note = the default member of the `askLambdaEndpoint` family, which `askLambdaEndpoint(…)`
 *         still calls (`askLambdaEndpoint.ts`)
 * .note = pass context.cache to enable response cache
 * .note = use struct: 'ancient' for handlers that don't understand wrapped payloads
 */
export const viaInvoke = async <TRequest, TResponse>(
  input: {
    which: {
      service: string;
      function: string;
    };
    event: TRequest;
    /**
     * .what = structure options
     * .why = extensible for future structure versions
     */
    struct?: {
      /**
       * .what = payload format to send
       * .why = ancient handlers don't understand wrapped { event, trail } structure
       * .default = 'contemp' (wrapped with trail)
       */
      payload?: LambdaEndpointDialect;
    };
    /**
     * .what = the class a peer's refusal (its ConstraintError / BadRequestError) is thrown as
     * .why = this caller composed the request, so by default a refusal is this caller's own
     *        malfunction — an api-gateway caller answers 500, never a 400 its caller cannot fix
     * .default = { as: 'LambdaEndpointRefusedError' }
     * .note = name `{ as: 'ConstraintError' }` only where the request forwards your own caller's
     *         input verbatim, so the fault truly is theirs to fix
     */
    refusal?: LambdaEndpointRefusal;
  },
  context: ContextAwsLambdaCaller & {
    cache?: {
      response?: SimpleCache<TResponse>;
      dedupe?: SimpleInMemoryCache<TResponse>;
    };
  },
): Promise<TResponse> => {
  // refuse an unknown refusal opt before any invoke is sent
  const refusal = asLambdaEndpointRefusal({ declared: input.refusal });

  // extract or generate the trail exid, and report the fallback if one was made.
  // shared with `runLambdaEndpoint.onSerialized` so the two loci cannot diverge
  // on the diagnostic — see `getOneTrailExid` for why that parity is structural
  // rather than a comment.
  const exid = getOneTrailExid({ log: context.log });

  // build the endpoint from the selector + ambient access (computes slug)
  const endpoint = asLambdaEndpoint({
    service: input.which.service,
    access: context.env.access,
    function: input.which.function,
  });

  // build payload — contemp wraps in `{ event, trail }`, ancient sends it flat
  //
  // 🔴 the branch tests for CONTEMP, so an unrecognized dialect falls to ANCIENT
  //    (rule.require.contemp-must-self-identify). we author every contemp caller,
  //    so a value we do not recognize was not written by one — and the fallback
  //    must be the dialect that assumes less. a fall to contemp would wrap a
  //    payload for a handler that never learned to unwrap it.
  //
  //    ⚠️ ABSENT is not unrecognized: it is the documented default, and it stays
  //       contemp so trail propagation holds for every caller that omits `struct`.
  const structOfPayload = input.struct?.payload ?? 'contemp';

  // a signer on the ancient dialect cannot ride the flat body, so it is refused rather than dropped:
  // a call the caller believes is signed must never go out unsigned
  assertLambdaAuthFitsFrame({
    hasAuth: Boolean(context.auth),
    carrier: 'wrapper',
    dialect: structOfPayload,
    slug: endpoint.slug,
  });

  // build the payload on demand: one token per invoke, bound to the exact slug invoked, minted
  // only on a cache miss, so a hit reads no private key and signs no token
  const getPayload = async (): Promise<unknown> => {
    if (structOfPayload !== 'contemp') return input.event;
    const auth = await getOneAuthOfFrame({
      auth: context.auth,
      audience: endpoint.slug,
    });
    return getLambdaPayload({ event: input.event, trail: { exid }, auth });
  };

  // get or create LambdaClient
  const sdkLambda = genLambdaSdk({
    sdk: context.aws?.lambda?.sdk,
    env: { region: context.env.region },
  });

  // prepare invocation input + context
  const invocationInput: InvocationInput = {
    endpoint,
    getPayload,
    exid,
    refusal,
  };
  const invocationContext: InvocationContext = {
    sdkLambda,
    log: context.log,
  };

  // build cache key generator; a pass-through ask never shares a key with a default ask
  const getCacheKey = (): string =>
    asAskLambdaCacheKeyOfRefusal({
      key: getAskLambdaCacheKey({
        endpoint,
        event: getAskLambdaCacheKeyEvent({
          event: input.event,
          auth: context.auth ?? null,
        }),
      }),
      refusal,
    });

  // get executor with cache wrapper
  const execute = asCachedExecutor<TResponse>({
    ...context.cache,
    getCacheKey,
  });

  // execute invocation
  return execute(invocationInput, invocationContext);
};
