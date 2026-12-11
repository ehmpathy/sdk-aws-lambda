import { JwtVerificationError, SimpleJwtAuthError } from 'simple-jwt-auth';

import { isLambdaAuthTokenFault } from './isLambdaAuthTokenFault';

const TEST_CASES = [
  {
    description: 'a wrong signature is the token',
    given: {
      error: new JwtVerificationError({ reason: 'signature is wrong' }),
    },
    expect: { output: true },
  },
  {
    description: 'a token that is no jwt is the token',
    given: {
      error: new SimpleJwtAuthError('token does not match shape of a jwt'),
    },
    expect: { output: true },
  },
  {
    description: 'a body that is no json is the token',
    given: { error: new SyntaxError('Unexpected token') },
    expect: { output: true },
  },
  {
    description: 'a coded crypto rejection of the signature bytes is the token',
    given: {
      error: Object.assign(new Error('bad signature'), {
        code: 'ERR_OSSL_EC_BAD_SIGNATURE',
      }),
    },
    expect: { output: true },
  },
  {
    description: 'a coded crypto layer rejection is the token',
    given: {
      error: Object.assign(new Error('bad digest'), {
        code: 'ERR_CRYPTO_INVALID_DIGEST',
      }),
    },
    expect: { output: true },
  },
  {
    description:
      'a coded node error from outside crypto is the verifier, so it is a malfunction',
    given: {
      error: Object.assign(new TypeError('bad arg'), {
        code: 'ERR_INVALID_ARG_TYPE',
      }),
    },
    expect: { output: false },
  },
  {
    description: 'a plain error is the verifier, so it is a malfunction',
    given: { error: new Error('boom') },
    expect: { output: false },
  },
  {
    description: 'a type error is the verifier, so it is a malfunction',
    given: { error: new TypeError('undefined is not a function') },
    expect: { output: false },
  },
  {
    description: 'an error with a code that is no crypto code is a malfunction',
    given: {
      error: Object.assign(new Error('no space'), { code: 'ENOSPC' }),
    },
    expect: { output: false },
  },
  {
    description: 'a thrown string is a malfunction',
    given: { error: 'boom' },
    expect: { output: false },
  },
  {
    description: 'a thrown null is a malfunction',
    given: { error: null },
    expect: { output: false },
  },
];

describe('isLambdaAuthTokenFault', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = isLambdaAuthTokenFault({ error: thisCase.given.error });
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
