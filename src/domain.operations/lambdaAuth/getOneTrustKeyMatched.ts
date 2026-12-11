/**
 * .what = the trust entry a token names, or undefined where none matches
 * .why = a trust entry matches on the pair `(issuer, kid)`: the issuer alone cannot tell a rotated
 *        key from its predecessor, and the key id alone cannot tell one issuer's key from another's
 */
export const getOneTrustKeyMatched = <
  TEntry extends { issuer: string; kid: string },
>(input: {
  entries: TEntry[];
  issuer: string | null;
  kid: string | null;
}): TEntry | undefined =>
  input.entries.find(
    (entry) => entry.issuer === input.issuer && entry.kid === input.kid,
  );
