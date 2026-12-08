import {
  asLambdaAuthEcho,
  LAMBDA_AUTH_ECHO_LENGTH_MAX,
} from './asLambdaAuthEcho';

const TEST_CASES = [
  {
    description: 'keeps null as null',
    given: { value: null },
    expect: { output: null },
  },
  {
    description: 'keeps a short string whole',
    given: { value: 'svc-gateway' },
    expect: { output: 'svc-gateway' },
  },
  {
    description: 'keeps a string at the bound whole',
    given: { value: 'a'.repeat(LAMBDA_AUTH_ECHO_LENGTH_MAX) },
    expect: { output: 'a'.repeat(LAMBDA_AUTH_ECHO_LENGTH_MAX) },
  },
  {
    description: 'cuts a string past the bound, and marks the cut',
    given: { value: 'a'.repeat(LAMBDA_AUTH_ECHO_LENGTH_MAX + 50) },
    expect: { output: `${'a'.repeat(LAMBDA_AUTH_ECHO_LENGTH_MAX)}…` },
  },
];

describe('asLambdaAuthEcho', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asLambdaAuthEcho(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
