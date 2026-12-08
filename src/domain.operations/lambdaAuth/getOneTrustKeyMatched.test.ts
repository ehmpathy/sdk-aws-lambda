import { getOneTrustKeyMatched } from './getOneTrustKeyMatched';

const ENTRIES = [
  { issuer: 'svc-gateway', kid: 'svc-gateway.2026-11', publicKey: 'pem-old' },
  { issuer: 'svc-gateway', kid: 'svc-gateway.2026-12', publicKey: 'pem-new' },
  { issuer: 'svc-other', kid: 'svc-gateway.2026-12', publicKey: 'pem-other' },
];

const TEST_CASES = [
  {
    description: 'a rotated key is told from its predecessor by the kid',
    given: { issuer: 'svc-gateway', kid: 'svc-gateway.2026-12' },
    expect: { publicKey: 'pem-new' },
  },
  {
    description:
      'one issuer is told from another by the issuer, with a shared kid',
    given: { issuer: 'svc-other', kid: 'svc-gateway.2026-12' },
    expect: { publicKey: 'pem-other' },
  },
  {
    description: 'a known issuer with an unknown kid matches none',
    given: { issuer: 'svc-gateway', kid: 'svc-gateway.2027-01' },
    expect: { publicKey: undefined },
  },
  {
    description: 'a token that names no issuer matches none',
    given: { issuer: null, kid: 'svc-gateway.2026-12' },
    expect: { publicKey: undefined },
  },
  {
    description: 'a token that names no kid matches none',
    given: { issuer: 'svc-gateway', kid: null },
    expect: { publicKey: undefined },
  },
];

describe('getOneTrustKeyMatched', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = getOneTrustKeyMatched({
        entries: ENTRIES,
        ...thisCase.given,
      });
      expect(output?.publicKey).toEqual(thisCase.expect.publicKey);
    }),
  );
});
