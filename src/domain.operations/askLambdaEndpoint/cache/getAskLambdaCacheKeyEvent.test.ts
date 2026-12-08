import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';

import { getAskLambdaCacheKeyEvent } from './getAskLambdaCacheKeyEvent';

describe('getAskLambdaCacheKeyEvent', () => {
  const event = { which: { job: { uuid: 'job-1' } } };

  test('keys on the event alone where no signer is set', () => {
    const output = getAskLambdaCacheKeyEvent({ event, auth: null });
    expect(output).toBe(event);
  });

  test('joins the claims into the key where a signer is set', async () => {
    const pair = await genLambdaAuthKeyPairForTest({ issuer: 'svc-gateway' });
    const output = getAskLambdaCacheKeyEvent({
      event,
      auth: { claims: { as: 'customer' }, signer: pair.signer },
    });
    expect(output).toEqual({ event, authClaims: { as: 'customer' } });
  });

  test('gives two callers on one event two different keys', async () => {
    const pair = await genLambdaAuthKeyPairForTest({ issuer: 'svc-gateway' });
    const keyOfCustomerOne = getAskLambdaCacheKeyEvent({
      event,
      auth: {
        claims: { as: 'customer', customerUuid: 'c1' },
        signer: pair.signer,
      },
    });
    const keyOfCustomerTwo = getAskLambdaCacheKeyEvent({
      event,
      auth: {
        claims: { as: 'customer', customerUuid: 'c2' },
        signer: pair.signer,
      },
    });
    expect(keyOfCustomerOne).not.toEqual(keyOfCustomerTwo);
  });
});
