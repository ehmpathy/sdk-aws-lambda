import { MalfunctionError } from 'helpful-errors';
import { addDuration, type IsoTimeStamp, now } from 'iso-time';
import { getError, given, then, useBeforeAll, when } from 'test-fns';
import { z } from 'zod';

import type { LambdaAuthSigner } from '@/src/domain.objects/LambdaAuthContext';
import { asLambdaAuthToken } from '@/src/domain.operations/lambdaAuth/asLambdaAuthToken';
import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';
import { asLambdaContext } from '@/src/domain.operations/runLambdaEndpoint/context/asLambdaContext';

import { genLambdaEndpoint } from '../genLambdaEndpoint';

/**
 * .what = a snapshot of each auth refusal, as a caller and an operator meet it
 * .why = the refusal text is a contract: a consumer reads its message, hint, and details, so a
 *        change to a hint's fix or the shape of the body must show in a pr's diff. only the bytes
 *        that vary by run are masked: the token length, the seconds, and the stamps
 */
const FUNCTION_NAME = 'svc-jobs-prod-getJob';
const EXID = 'exid:5d02e8b4-91c7-4f6a-b3e0-7a1c94d2f816';

const schemaOfInput = z.object({
  which: z.object({ job: z.object({ uuid: z.string() }) }),
  for: z.object({ customerUuid: z.string() }).optional(),
});
const schemaOfClaims = z.object({
  as: z.enum(['customer', 'provider', 'anonymous']),
  customerUuid: z.string().optional(),
});

const EVENT_OF_CUSTOMER_ONE = {
  which: { job: { uuid: 'job-1' } },
  for: { customerUuid: 'c1' },
};
const CLAIMS_OF_CUSTOMER_ONE = { as: 'customer', customerUuid: 'c1' } as const;

const getStampFromNow = (input: { seconds: number }): IsoTimeStamp =>
  addDuration(now(), { seconds: input.seconds });

/**
 * .what = masks the bytes that vary by run, so a snapshot pins the text and never the clock
 * .note = the masked value is parsed back to an object, so the snapshot renders as a nested object
 *         and never as one escaped string
 */
const asSnapshotSafe = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value)
      .replace(/"tokenLength":\d+/g, '"tokenLength":"<masked>"')
      .replace(/\\"tokenLength\\": \d+/g, '\\"tokenLength\\": \\"<masked>\\"')
      .replace(/\d+s ago/g, '<masked>s ago')
      .replace(/\d+s from now/g, '<masked>s from now')
      .replace(
        /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g,
        '<masked-stamp>',
      ),
  );

/**
 * .what = reads the class and the reason off a contemp refusal body, and fails on any other shape
 * .why = a snapshot alone is rewritten to whatever came back; this pins the class and the reason first
 */
const asContempRefusalOf = (
  response: unknown,
): { class: string; reason: string } => {
  const body = z
    .object({
      error: z.object({
        class: z.string(),
        details: z.object({ reason: z.string() }),
      }),
    })
    .parse(response);
  return { class: body.error.class, reason: body.error.details.reason };
};

/**
 * .what = reads the error type and the reason off an ancient refusal body, and fails on any other shape
 */
const asAncientRefusalOf = (
  response: unknown,
): { type: string; reason: string } => {
  const body = z
    .object({
      errorType: z.string(),
      details: z.object({ reason: z.string() }),
    })
    .parse(response);
  return { type: body.errorType, reason: body.details.reason };
};

const genScene = async () => {
  const pair = await genLambdaAuthKeyPairForTest({
    issuer: 'svc-gateway',
    kid: 'svc-gateway.2026-12',
  });
  const handler = genLambdaEndpoint.forAsk({
    schema: {
      input: schemaOfInput,
      output: z.object({ customerUuid: z.string().nullable() }),
    },
    auth: {
      trust: [pair.entry],
      claims: schemaOfClaims,
      covers: ({ payload, claims }) =>
        !payload.for || payload.for.customerUuid === claims.customerUuid,
    },
    invoke: async (_input, { auth }) => ({
      customerUuid: auth.claims.customerUuid ?? null,
    }),
  });
  return { pair, handler };
};

describe('genLambdaEndpoint.forAsk with auth, the refusals as snapshots', () => {
  given('[case1] each refusal reason, on the contemp dialect', () => {
    const scene = useBeforeAll(genScene);
    const run = async (input: {
      token?: string;
      event?: unknown;
      mint?: {
        now?: IsoTimeStamp;
        audience?: string;
        signer?: LambdaAuthSigner;
        claims?: object;
      };
    }) => {
      const token =
        input.token ??
        (input.mint
          ? await asLambdaAuthToken({
              claims: input.mint.claims ?? CLAIMS_OF_CUSTOMER_ONE,
              signer: input.mint.signer ?? scene.pair.signer,
              audience: input.mint.audience ?? FUNCTION_NAME,
              now: input.mint.now,
            })
          : null);
      return scene.handler(
        {
          event: input.event ?? EVENT_OF_CUSTOMER_ONE,
          trail: { exid: EXID },
          ...(token ? { auth: { token } } : {}),
        } as never,
        asLambdaContext({ functionName: FUNCTION_NAME }),
      );
    };

    when('[t0] the token is signed by a stranger', () => {
      then('the refusal body is pinned', async () => {
        const stranger = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
          kid: 'svc-gateway.2026-12',
        });
        const response = await run({ mint: { signer: stranger.signer } });
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'forged',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });

    when('[t1] the token is long past its exp', () => {
      then('the refusal body is pinned', async () => {
        const response = await run({
          mint: { now: getStampFromNow({ seconds: -600 }) },
        });
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'expired',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });

    when('[t2] the token is not valid until a time well ahead', () => {
      then('the refusal body is pinned', async () => {
        const response = await run({
          mint: { now: getStampFromNow({ seconds: 600 }) },
        });
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'early',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });

    when('[t3] the token was minted for another function', () => {
      then('the refusal body is pinned', async () => {
        const response = await run({
          mint: { audience: 'svc-jobs-prod-getOtherJob' },
        });
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'audience',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });

    when('[t4] the claims do not fit the endpoint schema', () => {
      then(
        'the refusal body is pinned, with no claimed value in it',
        async () => {
          const response = await run({ mint: { claims: { as: 'admin' } } });
          expect(asContempRefusalOf(response)).toEqual({
            class: 'ConstraintError',
            reason: 'claims',
          });
          expect(asSnapshotSafe(response)).toMatchSnapshot();
          expect(JSON.stringify(response)).not.toContain('admin');
        },
      );
    });

    when('[t5] the body names a caller the claims contradict', () => {
      then('the refusal body is pinned', async () => {
        const response = await run({
          event: {
            which: { job: { uuid: 'job-1' } },
            for: { customerUuid: 'c2' },
          },
          mint: {},
        });
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'contradicted',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });

    when('[t6] the token is no jwt', () => {
      then('the refusal body is pinned', async () => {
        const response = await run({ token: 'not-a-jwt' });
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'malformed',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });

    when('[t7] the request carries no token', () => {
      then('the refusal body is pinned', async () => {
        const response = await run({});
        expect(asContempRefusalOf(response)).toEqual({
          class: 'ConstraintError',
          reason: 'absent',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });
  });

  given('[case2] a caller on the ancient dialect, with a flat body', () => {
    const scene = useBeforeAll(genScene);

    when('[t0] the request carries no token', () => {
      then('the ancient refusal body is pinned', async () => {
        const response = await scene.handler(
          EVENT_OF_CUSTOMER_ONE as never,
          asLambdaContext({ functionName: FUNCTION_NAME }),
        );
        expect(asAncientRefusalOf(response)).toEqual({
          type: 'BadRequestError',
          reason: 'absent',
        });
        expect(asSnapshotSafe(response)).toMatchSnapshot();
      });
    });
  });

  given('[case3] a trust key the endpoint cannot use', () => {
    // a denylist: the whole error is kept, and only the volatile cause is masked
    const asHeadline = (error: Error & { metadata?: object }) => ({
      class: error.constructor.name,
      headline: error.message.split('\n')[0],
      metadata: { ...error.metadata, cause: '[masked]' },
    });

    when('[t0] the key getter fails', () => {
      then('the malfunction is pinned', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        const handler = genLambdaEndpoint.forAsk({
          schema: {
            input: schemaOfInput,
            output: z.object({ ok: z.boolean() }),
          },
          auth: {
            trust: [
              {
                ...pair.entry,
                key: async () => {
                  throw new Error('ParameterNotFound');
                },
              },
            ],
            claims: schemaOfClaims,
            covers: () => true,
          },
          invoke: async () => ({ ok: true }),
        });
        const token = await asLambdaAuthToken({
          claims: CLAIMS_OF_CUSTOMER_ONE,
          signer: pair.signer,
          audience: FUNCTION_NAME,
        });
        const error = await getError(
          handler(
            {
              event: EVENT_OF_CUSTOMER_ONE,
              trail: { exid: EXID },
              auth: { token },
            } as never,
            asLambdaContext({ functionName: FUNCTION_NAME }),
          ),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('auth trust key unreadable');
        expect(asSnapshotSafe(asHeadline(error))).toMatchSnapshot();
      });
    });

    when('[t1] the key is not a public key', () => {
      then('the malfunction is pinned', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        const handler = genLambdaEndpoint.forAsk({
          schema: {
            input: schemaOfInput,
            output: z.object({ ok: z.boolean() }),
          },
          auth: {
            trust: [{ ...pair.entry, key: 'not a pem' }],
            claims: schemaOfClaims,
            covers: () => true,
          },
          invoke: async () => ({ ok: true }),
        });
        const token = await asLambdaAuthToken({
          claims: CLAIMS_OF_CUSTOMER_ONE,
          signer: pair.signer,
          audience: FUNCTION_NAME,
        });
        const error = await getError(
          handler(
            {
              event: EVENT_OF_CUSTOMER_ONE,
              trail: { exid: EXID },
              auth: { token },
            } as never,
            asLambdaContext({ functionName: FUNCTION_NAME }),
          ),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('auth trust key unparseable');
        expect(asSnapshotSafe(asHeadline(error))).toMatchSnapshot();
      });
    });
  });
});
