import { asTrustEntryCacheKey } from './asTrustEntryCacheKey';

const TEST_CASES = [
  {
    description: 'the key joins the issuer and the kid',
    given: { issuer: 'svc-gateway', kid: 'svc-gateway.2026-12' },
    expect: { output: 'svc-gateway\nsvc-gateway.2026-12' },
  },
  {
    description: 'a rotated kid reads as another key',
    given: { issuer: 'svc-gateway', kid: 'svc-gateway.2027-01' },
    expect: { output: 'svc-gateway\nsvc-gateway.2027-01' },
  },
];

describe('asTrustEntryCacheKey', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asTrustEntryCacheKey({
        entry: { ...thisCase.given, key: 'pem' },
      });
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
