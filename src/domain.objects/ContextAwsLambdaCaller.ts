import type { LambdaClient } from '@aws-sdk/client-lambda';
import type { EnvironmentAccessTier } from 'sdk-environment';
import type { ContextLogTrail } from 'sdk-logs';

import type { LambdaAuthCaller } from './LambdaAuthContext';

/**
 * .what = caller-side context to invoke lambda endpoints
 * .why = the context for code that INVOKES a lambda
 *        (askLambdaEndpoint, getOneLambdaContract, getAllLambdaContracts share it)
 *
 * - log: required (extends ContextLogTrail) for trail propagation + observability
 * - env: the caller's ambient runtime; access is required (no default) per
 *        rule.require.env-access-in-context. access is the canonical
 *        EnvironmentAccessTier (test | prep | prod) from sdk-environment
 * - aws: injectable sdk client (dependency injection: test seams, reuse)
 * - auth: who the caller signs as. with it, each invoke carries a signed token, bound to the
 *         one function it targets, beside the trail
 */
export interface ContextAwsLambdaCaller extends ContextLogTrail {
  auth?: LambdaAuthCaller;
  env: {
    access: EnvironmentAccessTier;
    region?: string;
  };
  aws?: {
    lambda?: { sdk?: LambdaClient };
  };
}
