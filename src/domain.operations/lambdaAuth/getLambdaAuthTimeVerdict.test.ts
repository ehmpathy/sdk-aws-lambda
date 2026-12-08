import {
  getLambdaAuthTimeVerdict,
  LAMBDA_AUTH_SKEW_SECONDS,
} from './getLambdaAuthTimeVerdict';

const NOW = 1_800_000_000;

const TEST_CASES = [
  {
    description: 'inside the window is no verdict',
    given: { nowSeconds: NOW, exp: NOW + 30, nbf: NOW - 30 },
    expect: { output: null },
  },
  {
    description: 'a token with no nbf is no verdict inside its exp',
    given: { nowSeconds: NOW, exp: NOW + 30, nbf: null },
    expect: { output: null },
  },
  {
    description: 'past exp but inside the skew is no verdict',
    given: { nowSeconds: NOW, exp: NOW - LAMBDA_AUTH_SKEW_SECONDS, nbf: null },
    expect: { output: null },
  },
  {
    description:
      'one second past the skew is expired, with the seconds past exp',
    given: {
      nowSeconds: NOW,
      exp: NOW - LAMBDA_AUTH_SKEW_SECONDS - 1,
      nbf: null,
    },
    expect: {
      output: { kind: 'expired', secondsAgo: LAMBDA_AUTH_SKEW_SECONDS + 1 },
    },
  },
  {
    description: 'before nbf but inside the skew is no verdict',
    given: {
      nowSeconds: NOW,
      exp: NOW + 60,
      nbf: NOW + LAMBDA_AUTH_SKEW_SECONDS,
    },
    expect: { output: null },
  },
  {
    description: 'one second before the skew is early, with the seconds ahead',
    given: {
      nowSeconds: NOW,
      exp: NOW + 600,
      nbf: NOW + LAMBDA_AUTH_SKEW_SECONDS + 1,
    },
    expect: {
      output: {
        kind: 'early',
        secondsAhead: LAMBDA_AUTH_SKEW_SECONDS + 1,
        nbf: NOW + LAMBDA_AUTH_SKEW_SECONDS + 1,
      },
    },
  },
];

describe('getLambdaAuthTimeVerdict', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = getLambdaAuthTimeVerdict(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
