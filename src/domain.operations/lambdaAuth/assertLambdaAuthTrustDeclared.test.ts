import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { assertLambdaAuthTrustDeclared } from './assertLambdaAuthTrustDeclared';

/**
 * .what = the error as a caller meets it: class, headline, and the whole metadata
 */
const asCallerView = (
  error: Error & { metadata?: object },
): { class: string; headline: string | undefined; metadata: object } => ({
  class: error.constructor.name,
  headline: error.message.split('\n')[0],
  metadata: error.metadata ?? {},
});

describe('assertLambdaAuthTrustDeclared', () => {
  const entry = (issuer: string, kid: string) => ({
    issuer,
    kid,
    key: 'pem',
  });

  it('accepts one entry per (issuer, kid), even with a shared issuer', () => {
    expect(() =>
      assertLambdaAuthTrustDeclared({
        trust: [
          entry('svc-a', 'k1'),
          entry('svc-a', 'k2'),
          entry('svc-b', 'k1'),
        ],
      }),
    ).not.toThrow();
  });

  it('refuses an empty list', async () => {
    const error = await getError(() =>
      assertLambdaAuthTrustDeclared({ trust: [] }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
    expect(error.message).toContain('auth.trust is empty');
    expect(asCallerView(error)).toMatchSnapshot();
  });

  it('refuses one (issuer, kid) declared twice', async () => {
    const error = await getError(() =>
      assertLambdaAuthTrustDeclared({
        trust: [entry('svc-a', 'k1'), entry('svc-a', 'k1')],
      }),
    );
    expect(error).toBeInstanceOf(ConstraintError);
    expect(error.message).toContain('twice');
    expect(asCallerView(error)).toMatchSnapshot();
  });
});
