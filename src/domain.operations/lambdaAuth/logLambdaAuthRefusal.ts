import type { ContextLogTrail } from 'sdk-logs';

import type { LambdaAuthRefusedError } from '@/src/domain.objects/LambdaAuthRefusedError';

/**
 * .what = writes the one warn line an auth refusal leaves on the endpoint's trail
 * .why = both auth middlewares refuse, and an operator who filters on `lambda.auth.refused` must
 *        meet one shape for every reason (`rule.forbid.parallel-codepaths`). the hint is dropped:
 *        it is advice for the caller and rides the refusal, never the log
 */
export const logLambdaAuthRefusal = (input: {
  log: ContextLogTrail['log'] | undefined;
  refusal: LambdaAuthRefusedError;
}): void => {
  const { hint: _hint, ...metadata } = input.refusal.metadata ?? {};
  input.log?.warn('lambda.auth.refused', metadata);
};
