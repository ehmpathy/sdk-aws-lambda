import { asJwtIssuerUnverified } from './asJwtIssuerUnverified';

const asToken = (body: unknown): string =>
  `e30.${Buffer.from(JSON.stringify(body)).toString('base64url')}.sig`;

const TEST_CASES = [
  {
    description: 'reads the issuer of a body that names one',
    given: { token: asToken({ iss: 'svc-gateway', sub: 'x' }) },
    expect: { output: 'svc-gateway' },
  },
  {
    description: 'answers null for a body with no issuer',
    given: { token: asToken({ sub: 'x' }) },
    expect: { output: null },
  },
  {
    description: 'answers null for an issuer that is not a string',
    given: { token: asToken({ iss: 7 }) },
    expect: { output: null },
  },
];

describe('asJwtIssuerUnverified', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asJwtIssuerUnverified(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );

  test('throws a SyntaxError for a body that is no json object', () => {
    expect(() => asJwtIssuerUnverified({ token: asToken('text') })).toThrow(
      SyntaxError,
    );
    expect(() => asJwtIssuerUnverified({ token: 'a.b.c' })).toThrow(
      SyntaxError,
    );
  });
});
