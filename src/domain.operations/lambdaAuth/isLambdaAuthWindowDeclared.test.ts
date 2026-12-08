import { isLambdaAuthWindowDeclared } from './isLambdaAuthWindowDeclared';

const TEST_CASES = [
  {
    description: 'a finite exp and a finite nbf is declared',
    given: { exp: 1_800_000_060, nbf: 1_800_000_000 },
    expect: { output: true },
  },
  {
    description: 'a finite exp and an absent nbf is declared',
    given: { exp: 1_800_000_060, nbf: undefined },
    expect: { output: true },
  },
  {
    description: 'an absent exp is not declared',
    given: { exp: undefined, nbf: 1_800_000_000 },
    expect: { output: false },
  },
  {
    description: 'a string exp is not declared',
    given: { exp: '1800000060', nbf: null },
    expect: { output: false },
  },
  {
    description: 'a nan exp is not declared',
    given: { exp: Number.NaN, nbf: null },
    expect: { output: false },
  },
  {
    description: 'an infinite exp is not declared',
    given: { exp: Number.POSITIVE_INFINITY, nbf: null },
    expect: { output: false },
  },
  {
    description: 'a string nbf is not declared',
    given: { exp: 1_800_000_060, nbf: '1800000000' },
    expect: { output: false },
  },
];

describe('isLambdaAuthWindowDeclared', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = isLambdaAuthWindowDeclared(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
