import { ConstraintError } from 'helpful-errors';

import type { LambdaEndpointDialect } from '@/src/domain.objects/LambdaEndpointDialect';
import type { TrailCarrier } from '@/src/domain.objects/TrailCarrier';

/**
 * .what = refuses a signer that has no frame to ride, so a token is never dropped
 * .why = a token rides the contemp `{ event, trail, auth }` frame of a direct invoke, and nowhere
 *        else. an ancient body is flat, and an api gateway envelope is built by aws. both
 *        boundaries that frame a payload, the ask and the run, and the run's own two loci, meet
 *        this one guarantee, so it is stated once (`rule.forbid.parallel-codepaths`)
 *
 * .note = a no-op where no signer is set
 */
export const assertLambdaAuthFitsFrame = (input: {
  hasAuth: boolean;
  carrier: TrailCarrier;
  dialect: LambdaEndpointDialect;
  slug: string | null;
}): void => {
  if (!input.hasAuth) return;

  // an api gateway envelope is built by aws, so no caller can place a token in it
  if (input.carrier === 'headers')
    ConstraintError.throw(
      'an api gateway event cannot carry an auth token, since aws builds its envelope',
      {
        ...(input.slug ? { slug: input.slug } : {}),
        hint: 'drop the signer (`context.auth` on an ask, `auth` on a run); auth rides the { event, trail, auth } frame of a direct invoke only',
      },
    );

  // an ancient body is flat, so there is no frame beside it to carry a token
  if (input.dialect !== 'contemp')
    ConstraintError.throw(
      'a signer needs the contemp dialect, since the token rides the { event, trail, auth } frame',
      {
        ...(input.slug ? { slug: input.slug } : {}),
        hint: "drop the signer (`context.auth` on an ask, `auth` on a run), or drop `struct: { payload: 'ancient' }`",
      },
    );
};
