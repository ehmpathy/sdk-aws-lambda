import { ConstraintError } from 'helpful-errors';

import type { LambdaAuthEndpoint } from '@/src/domain.objects/LambdaAuthContext';

/**
 * .what = refuses a trust list that cannot verify any caller, at the endpoint's construction
 * .why = a bad list otherwise surfaces at the first request of a cold container, as a refusal of
 *        every caller. an empty list trusts no one; a repeat of one `(issuer, kid)` leaves the
 *        match to list order, so a rotation would verify against the wrong key
 */
export const assertLambdaAuthTrustDeclared = (input: {
  trust: LambdaAuthEndpoint<unknown, unknown>['trust'];
}): void => {
  // an empty list trusts no caller
  if (!input.trust.length)
    ConstraintError.throw('auth.trust is empty, so no caller can verify', {
      hint: 'declare one { issuer, kid, key } entry per signer this endpoint trusts',
    });

  // one `(issuer, kid)` names one key
  const pairs = Array.from(
    input.trust,
    (entry) => `${entry.issuer}/${entry.kid}`,
  );
  const repeat = pairs.find((pair, index) => pairs.indexOf(pair) !== index);
  if (repeat)
    ConstraintError.throw('auth.trust declares one (issuer, kid) twice', {
      pair: repeat,
      hint: 'keep one entry per (issuer, kid); rotate by a new kid',
    });
};
