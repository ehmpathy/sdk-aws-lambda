import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import { assertLambdaAuthFitsFrame } from './assertLambdaAuthFitsFrame';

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

describe('assertLambdaAuthFitsFrame', () => {
  test('no signer needs no frame, on any carrier or dialect', () => {
    expect(() =>
      assertLambdaAuthFitsFrame({
        hasAuth: false,
        carrier: 'headers',
        dialect: 'ancient',
        slug: null,
      }),
    ).not.toThrow();
  });

  test('a signer on the wrapper carrier with the contemp dialect fits', () => {
    expect(() =>
      assertLambdaAuthFitsFrame({
        hasAuth: true,
        carrier: 'wrapper',
        dialect: 'contemp',
        slug: 'svc-jobs-prod-getJob',
      }),
    ).not.toThrow();
  });

  test('a signer on an api gateway event is refused with the carrier reason', () => {
    const error = getError(() =>
      assertLambdaAuthFitsFrame({
        hasAuth: true,
        carrier: 'headers',
        dialect: 'contemp',
        slug: null,
      }),
    );

    expect(error).toBeInstanceOf(ConstraintError);
    expect(error.message).toContain(
      'an api gateway event cannot carry an auth token',
    );
    expect(asCallerView(error)).toMatchSnapshot();
  });

  test('a signer on an api gateway event hears the carrier reason before the dialect one', () => {
    const error = getError(() =>
      assertLambdaAuthFitsFrame({
        hasAuth: true,
        carrier: 'headers',
        dialect: 'ancient',
        slug: null,
      }),
    );

    expect(error.message).toContain(
      'an api gateway event cannot carry an auth token',
    );
  });

  test('a signer on the ancient dialect is refused with the dialect reason, and the slug', () => {
    const error = getError(() =>
      assertLambdaAuthFitsFrame({
        hasAuth: true,
        carrier: 'wrapper',
        dialect: 'ancient',
        slug: 'svc-jobs-prod-getJob',
      }),
    );

    expect(error).toBeInstanceOf(ConstraintError);
    expect(error.message).toContain('a signer needs the contemp dialect');
    expect((error as ConstraintError).metadata).toMatchObject({
      slug: 'svc-jobs-prod-getJob',
    });
    expect(asCallerView(error)).toMatchSnapshot();
  });
});
