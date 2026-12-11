import { given, then, when } from 'test-fns';

import { genLambdaAuthKeyPairForTest } from './genLambdaAuthKeyPairForTest';

describe('genLambdaAuthKeyPairForTest', () => {
  given('an issuer and a kid', () => {
    when('[t0] a pair is generated', () => {
      then(
        'the signer and the entry carry the issuer and the kid',
        async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-12',
          });

          // the key bytes vary by run, so each is masked to its type
          expect({
            signer: {
              ...pair.signer,
              privateKey: `<masked, ${typeof pair.signer.privateKey}>`,
            },
            entry: { ...pair.entry, key: `<masked, ${typeof pair.entry.key}>` },
          }).toMatchSnapshot();
        },
      );
    });

    when('[t1] two pairs are generated for one issuer', () => {
      then(
        'the keys differ, so a second pair is a stranger to the first',
        async () => {
          const first = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const second = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          expect(first.entry.key).not.toEqual(second.entry.key);
        },
      );
    });
  });

  given('an issuer and no kid', () => {
    when('[t0] a pair is generated', () => {
      then('the kid defaults to the issuer with a test suffix', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        expect(pair.signer.kid).toEqual('svc-gateway.test');
        expect(pair.entry.kid).toEqual('svc-gateway.test');
      });
    });
  });
});
