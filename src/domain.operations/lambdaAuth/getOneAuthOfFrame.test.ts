import { given, then, useBeforeAll, when } from 'test-fns';

import { genLambdaAuthKeyPairForTest } from './genLambdaAuthKeyPairForTest';
import { getOneAuthOfFrame } from './getOneAuthOfFrame';

describe('getOneAuthOfFrame', () => {
  given('[case1] a caller that declared no signer', () => {
    when('[t0] the frame auth is minted', () => {
      then('it is null, for an absent auth', async () => {
        const auth = await getOneAuthOfFrame({
          auth: null,
          audience: 'svc-jobs-prod-getJob',
        });
        expect(auth).toEqual(null);
      });

      then('it is null, for an undefined auth', async () => {
        const auth = await getOneAuthOfFrame({
          auth: undefined,
          audience: 'svc-jobs-prod-getJob',
        });
        expect(auth).toEqual(null);
      });
    });
  });

  given('[case2] a caller that declared a signer', () => {
    const pair = useBeforeAll(async () =>
      genLambdaAuthKeyPairForTest({ issuer: 'svc-gateway' }),
    );

    when('[t0] the frame auth is minted', () => {
      then('it carries one compact jwt as its token', async () => {
        const auth = await getOneAuthOfFrame({
          auth: { claims: { as: 'customer' }, signer: pair.signer },
          audience: 'svc-jobs-prod-getJob',
        });
        expect(auth?.token.split('.')).toHaveLength(3);
      });
    });
  });
});
