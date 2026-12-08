import { MalfunctionError } from 'helpful-errors';
import { getError } from 'test-fns';

import { asLambdaAuthToken } from './asLambdaAuthToken';
import { genLambdaAuthKeyPairForTest } from './genLambdaAuthKeyPairForTest';

/**
 * .what = reads a part of a jwt as the object it carries
 */
const asJwtPartParsed = (input: { token: string; index: 0 | 1 }): unknown =>
  JSON.parse(
    Buffer.from(input.token.split('.')[input.index]!, 'base64url').toString(),
  );

describe('asLambdaAuthToken', () => {
  test('a private key getter that rejects raises a malfunction that names the signer', async () => {
    const { signer } = await genLambdaAuthKeyPairForTest({
      issuer: 'svc-gateway',
    });
    const error = await getError(
      asLambdaAuthToken({
        claims: { as: 'customer' },
        signer: {
          ...signer,
          privateKey: async () => {
            throw new Error('keyrack is locked');
          },
        },
        audience: 'svc-jobs-prod-getJob',
      }),
    );

    expect(error).toBeInstanceOf(MalfunctionError);
    expect(error.message).toContain('auth signer key unreadable');
    expect((error as MalfunctionError).metadata).toMatchObject({
      issuer: 'svc-gateway',
      kid: signer.kid,
    });

    // the whole contract a gateway developer meets, with only the cause masked
    const metadata = (error as MalfunctionError).metadata ?? {};
    expect({
      class: error.constructor.name,
      headline: error.message.split('\n')[0],
      metadata: { ...metadata, cause: '[masked]' },
    }).toMatchSnapshot();
  });

  test('a private key getter that resolves mints a three part token', async () => {
    const { signer } = await genLambdaAuthKeyPairForTest({
      issuer: 'svc-gateway',
    });
    const token = await asLambdaAuthToken({
      claims: { as: 'customer' },
      signer,
      audience: 'svc-jobs-prod-getJob',
    });

    expect(token.split('.')).toHaveLength(3);

    // the token as a svc-jobs endpoint reads it: the header whole, and the body with only the
    // moments masked, as the window `exp - iat` and `nbf` against `iat` are asserted beside it
    const header = asJwtPartParsed({ token, index: 0 });
    const body = asJwtPartParsed({ token, index: 1 }) as {
      iat: number;
      exp: number;
      nbf: number;
    };
    expect(body.exp - body.iat).toEqual(60);
    expect(body.nbf).toEqual(body.iat);
    expect({
      header,
      body: { ...body, iat: '<masked>', exp: '<masked>', nbf: '<masked>' },
    }).toMatchSnapshot();
  });
});
