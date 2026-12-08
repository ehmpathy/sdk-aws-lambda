/**
 * .what = the auth context journey, through the public api alone
 * .why = an endpoint reads its caller from a signed, verified context, never from the body. this
 *        proves the happy path and each refusal as a consumer meets them, from the package's own exports
 */
import { getError, given, then, useBeforeAll, useThen, when } from 'test-fns';
import { z } from 'zod';

import {
  genLambdaAuthKeyPairForTest,
  genLambdaEndpoint,
  runLambdaEndpoint,
} from '../src/index';

const FUNCTION_NAME = 'svc-jobs-prod-getJob';

/**
 * .what = masks the bytes of a refusal that vary by run, and no other byte
 * .why = the whole refusal body is snapshotted, so a field no one predicted still shows in a diff.
 *        the token length varies with the claims, and the message repeats the details as text
 */
const asRefusalMasked = (output: unknown): unknown =>
  JSON.parse(
    JSON.stringify(output)
      .replace(/"tokenLength":\d+/g, '"tokenLength":"<masked>"')
      .replace(/\\"tokenLength\\": \d+/g, '\\"tokenLength\\": \\"<masked>\\"'),
  );

describe('user journey: an endpoint that reads its caller from signed claims', () => {
  given('[case1] a getJob endpoint that trusts svc-gateway', () => {
    const scene = useBeforeAll(async () => {
      const pair = await genLambdaAuthKeyPairForTest({
        issuer: 'svc-gateway',
        kid: 'svc-gateway.2026-12',
      });
      const stranger = await genLambdaAuthKeyPairForTest({
        issuer: 'svc-gateway',
        kid: 'svc-gateway.2026-12',
      });
      const handler = genLambdaEndpoint.forAsk({
        schema: {
          input: z.object({
            which: z.object({ job: z.string() }),
            for: z.object({ customerUuid: z.string() }).optional(),
          }),
          output: z.object({ customerUuid: z.string().nullable() }),
        },
        auth: {
          trust: [pair.entry],
          claims: z.object({
            as: z.enum(['customer', 'provider']),
            customerUuid: z.string().optional(),
          }),
          covers: ({ payload, claims }) =>
            !payload.for || payload.for.customerUuid === claims.customerUuid,
        },
        invoke: async (_input, { auth }) => ({
          customerUuid: auth.claims.customerUuid ?? null,
        }),
      });
      return { pair, stranger, handler };
    });

    const run = async (input: {
      event: object;
      signer?: 'trusted' | 'stranger' | null;
      claims?: object;
    }): Promise<unknown> =>
      runLambdaEndpoint.onReferenced({
        event: input.event,
        handler: scene.handler,
        context: { functionName: FUNCTION_NAME },
        ...(input.signer
          ? {
              auth: {
                claims: input.claims ?? { as: 'customer', customerUuid: 'c1' },
                signer:
                  input.signer === 'trusted'
                    ? scene.pair.signer
                    : scene.stranger.signer,
              },
            }
          : {}),
      });

    when('[t0] the gateway signs customer c1, and the body agrees', () => {
      const output = useThen('the call runs', async () =>
        run({
          event: {
            which: { job: 'job-1' },
            for: { customerUuid: 'c1' },
          },
          signer: 'trusted',
        }),
      );

      then('the handler reads the caller from the verified claims', () => {
        expect(output).toEqual({ customerUuid: 'c1' });
        expect(output).toMatchSnapshot();
      });
    });

    when('[t1] the token is signed by a stranger', () => {
      const output = useThen('the call is made', async () =>
        run({ event: { which: { job: 'job-1' } }, signer: 'stranger' }),
      );

      then('the call is refused forged', () => {
        expect(output).toMatchObject({
          error: { class: 'ConstraintError', details: { reason: 'forged' } },
        });
        expect(asRefusalMasked(output)).toMatchSnapshot();
      });
    });

    when('[t2] the call carries no token', () => {
      const output = useThen('the call is made', async () =>
        run({ event: { which: { job: 'job-1' } } }),
      );

      then('the call is refused absent', () => {
        expect(output).toMatchObject({
          error: { class: 'ConstraintError', details: { reason: 'absent' } },
        });
        expect(asRefusalMasked(output)).toMatchSnapshot();
      });
    });

    when('[t3] the body names a customer the claims contradict', () => {
      const output = useThen('the call is made', async () =>
        run({
          event: {
            which: { job: 'job-1' },
            for: { customerUuid: 'c2' },
          },
          signer: 'trusted',
        }),
      );

      then('the call is refused contradicted', () => {
        expect(output).toMatchObject({
          error: {
            class: 'ConstraintError',
            details: { reason: 'contradicted' },
          },
        });
        expect(asRefusalMasked(output)).toMatchSnapshot();
      });
    });
  });

  given(
    '[case1b] the same endpoint, and a signer whose claims break the schema',
    () => {
      const scene = useBeforeAll(async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
          kid: 'svc-gateway.2026-12',
        });
        const handler = genLambdaEndpoint.forAsk({
          schema: {
            input: z.object({ which: z.object({ job: z.string() }) }),
            output: z.object({ ok: z.boolean() }),
          },
          auth: {
            trust: [pair.entry],
            claims: z.object({ as: z.enum(['customer', 'provider']) }),
            covers: () => true,
          },
          invoke: async () => ({ ok: true }),
        });
        return { pair, handler };
      });

      when(
        '[t0] the signed claims name a role the schema does not know',
        () => {
          const output = useThen('the call is made', async () =>
            runLambdaEndpoint.onReferenced({
              event: { which: { job: 'job-1' } },
              handler: scene.handler,
              context: { functionName: FUNCTION_NAME },
              auth: { claims: { as: 'admin' }, signer: scene.pair.signer },
            }),
          );

          then('the call is refused claims', () => {
            expect(output).toMatchObject({
              error: {
                class: 'ConstraintError',
                details: { reason: 'claims' },
              },
            });
            expect(asRefusalMasked(output)).toMatchSnapshot();
          });
        },
      );
    },
  );

  given(
    '[case1c] an auth endpoint in prep, asked to introspect with no token',
    () => {
      const scene = useBeforeAll(async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
          kid: 'svc-gateway.2026-12',
        });
        // the box is filled from inside the handler, so a run of the handler would show
        const calls = { count: 0 };
        const handler = genLambdaEndpoint.forAsk(
          {
            schema: {
              input: z.object({ which: z.object({ job: z.string() }) }),
              output: z.object({ ok: z.boolean() }),
            },
            auth: {
              trust: [pair.entry],
              claims: z.object({ as: z.string() }),
              covers: () => true,
            },
            invoke: async () => {
              calls.count += 1;
              return { ok: true };
            },
          },
          { env: { access: 'prep' } },
        );
        return { handler, calls };
      });

      when('[t0] the request is { introspect: schema }, with no signer', () => {
        const output = useThen('the call runs', async () =>
          runLambdaEndpoint.onReferenced({
            event: { introspect: 'schema' },
            handler: scene.handler,
            context: { functionName: FUNCTION_NAME },
          }),
        );

        then('the published schema answers, and the handler never runs', () => {
          expect(output).toMatchSnapshot();
          expect(scene.calls.count).toEqual(0);
        });
      });
    },
  );

  given('[case1d] a handler that reads the raw invoke it was sent', () => {
    const scene = useBeforeAll(async () => {
      const pair = await genLambdaAuthKeyPairForTest({
        issuer: 'svc-gateway',
        kid: 'svc-gateway.2026-12',
      });
      const handler = genLambdaEndpoint.forAsk({
        schema: {
          input: z.object({ which: z.object({ job: z.string() }) }),
          output: z.object({ raw: z.unknown() }),
        },
        auth: {
          trust: [pair.entry],
          claims: z.object({ as: z.string() }),
          covers: () => true,
        },
        invoke: async ({ event }) => ({ raw: event._.raw }),
      });
      return { pair, handler };
    });

    when('[t0] a signed call arrives', () => {
      const output = useThen('the call runs', async () =>
        runLambdaEndpoint.onReferenced({
          event: { which: { job: 'job-1' } },
          handler: scene.handler,
          context: { functionName: FUNCTION_NAME },
          trail: { exid: 'exid:00000000-0000-4000-8000-000000000000' },
          auth: { claims: { as: 'customer' }, signer: scene.pair.signer },
        }),
      );

      then(
        'the raw invoke keeps the event and the trail, and carries no token',
        () => {
          expect(output).toEqual({
            raw: {
              event: { which: { job: 'job-1' } },
              trail: { exid: 'exid:00000000-0000-4000-8000-000000000000' },
            },
          });
          expect(output).toMatchSnapshot();
        },
      );
    });
  });

  given(
    '[case1e] an endpoint with no auth, and a flat body that has its own auth key',
    () => {
      const scene = useBeforeAll(async () => {
        const handler = genLambdaEndpoint.forAsk({
          schema: {
            input: z.object({
              which: z.object({ job: z.string() }),
              auth: z.object({ token: z.string() }),
            }),
            output: z.object({ auth: z.object({ token: z.string() }) }),
          },
          invoke: async ({ event }) => ({ auth: event.payload.auth }),
        });
        return { handler };
      });

      when('[t0] the body is sent as a flat event', () => {
        const output = useThen('the call runs', async () =>
          runLambdaEndpoint.onReferenced({
            event: { which: { job: 'job-1' }, auth: { token: 'not.a.jwt' } },
            handler: scene.handler,
            context: { functionName: FUNCTION_NAME },
            struct: { payload: 'ancient' },
          }),
        );

        then('the body keeps its own auth key whole', () => {
          expect(output).toEqual({ auth: { token: 'not.a.jwt' } });
          expect(output).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] an endpoint whose trust key cannot be read', () => {
    const scene = useBeforeAll(async () => {
      const pair = await genLambdaAuthKeyPairForTest({
        issuer: 'svc-gateway',
        kid: 'svc-gateway.2026-12',
      });
      const handler = genLambdaEndpoint.forAsk({
        schema: {
          input: z.object({ which: z.object({ job: z.string() }) }),
          output: z.object({ ok: z.boolean() }),
        },
        auth: {
          trust: [
            {
              issuer: pair.entry.issuer,
              kid: pair.entry.kid,
              key: async () => {
                throw new Error('secret manager is down');
              },
            },
          ],
          claims: z.object({ as: z.string() }),
          covers: () => true,
        },
        invoke: async () => ({ ok: true }),
      });
      return { pair, handler };
    });

    when('[t0] a signed call arrives', () => {
      const malfunction = useThen('the call fails', async () => {
        const error = await getError(
          runLambdaEndpoint.onReferenced({
            event: { which: { job: 'job-1' } },
            handler: scene.handler,
            context: { functionName: FUNCTION_NAME },
            auth: { claims: { as: 'customer' }, signer: scene.pair.signer },
          }),
        );

        // the whole contract the operator meets, with only the cause masked
        const metadata =
          (error as unknown as { metadata?: Record<string, unknown> })
            .metadata ?? {};
        return {
          class: error.constructor.name,
          headline: error.message.split('\n')[0],
          metadata: { ...metadata, cause: '[masked]' },
        };
      });

      then('the call fails closed, as a malfunction not a refusal', () => {
        expect(malfunction.class).toEqual('MalfunctionError');
        expect(malfunction).toMatchSnapshot();
      });
    });
  });
});
