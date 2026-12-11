import { addDuration, type IsoTimeStamp, now } from 'iso-time';
import { getError, given, then, useBeforeAll, when } from 'test-fns';
import { z } from 'zod';

import type {
  LambdaAuthEndpoint,
  LambdaAuthSigner,
  LambdaAuthTrustEntry,
} from '@/src/domain.objects/LambdaAuthContext';
import { asLambdaAuthToken } from '@/src/domain.operations/lambdaAuth/asLambdaAuthToken';
import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';
import { asLambdaContext } from '@/src/domain.operations/runLambdaEndpoint/context/asLambdaContext';

import { genLambdaEndpoint } from '../genLambdaEndpoint';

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
const schemaOfOutput = z.object({
  customerUuid: z.string().nullable(),
  exid: z.string().nullable(),
});

/**
 * .what = a getJob endpoint that trusts the given entries
 * .why = the body's `for` is a caller the claims must agree with, as svc-jobs declares it
 */
const genAuthedEndpoint = (input: { trust: LambdaAuthTrustEntry[] }) =>
  genLambdaEndpoint.forAsk({
    schema: { input: schemaOfInput, output: schemaOfOutput },
    auth: {
      trust: input.trust,
      claims: schemaOfClaims,
      covers: ({ payload, claims }) =>
        !payload.for || payload.for.customerUuid === claims.customerUuid,
    },
    invoke: async (_input, { log, auth }) => ({
      customerUuid: auth.claims.customerUuid ?? null,
      exid: log.trail?.exid ?? null,
    }),
  });

/**
 * .what = an endpoint that declares no auth
 */
const genPlainEndpoint = () =>
  genLambdaEndpoint.forAsk({
    schema: { input: schemaOfInput, output: z.object({ ok: z.boolean() }) },
    invoke: async () => ({ ok: true }),
  });

/**
 * .what = a scene: one key pair, and a getJob endpoint that trusts it
 * .why = a throwaway pair is enough, since no deployed config is involved
 */
const genScene = async () => {
  const pair = await genLambdaAuthKeyPairForTest({
    issuer: 'svc-gateway',
    kid: 'svc-gateway.2026-12',
  });
  return { pair, handler: genAuthedEndpoint({ trust: [pair.entry] }) };
};

/**
 * .what = the frame a contemp caller sends, with a token when one is given
 */
const genFrame = (input: { event: unknown; token?: string }) => ({
  event: input.event,
  trail: { exid: EXID },
  ...(input.token ? { auth: { token: input.token } } : {}),
});

const EVENT_OF_CUSTOMER_ONE = {
  which: { job: { uuid: 'job-1' } },
  for: { customerUuid: 'c1' },
};
const EVENT_OF_NO_CALLER = { which: { job: { uuid: 'job-1' } } };
const CLAIMS_OF_CUSTOMER_ONE = { as: 'customer', customerUuid: 'c1' } as const;

/** .what = the stamp `seconds` from now; negative reaches the past */
const getStampFromNow = (input: { seconds: number }): IsoTimeStamp =>
  addDuration(now(), { seconds: input.seconds });

/**
 * .what = the error of a contemp refusal body, or fails the test
 */
const getRefusal = (input: { response: unknown }) => {
  const body = input.response as {
    error?: { class: string; message: string; details?: any };
  };
  if (!body.error)
    throw new Error(`expected a refusal body, found ${JSON.stringify(body)}`);
  return body.error;
};

const ctx = () => asLambdaContext({ functionName: FUNCTION_NAME });

describe('genLambdaEndpoint.forAsk with auth', () => {
  given('[case1] a getJob endpoint that trusts svc-gateway', () => {
    const scene = useBeforeAll(genScene);
    const mint = (claims: object) =>
      asLambdaAuthToken({
        claims,
        signer: scene.pair.signer,
        audience: FUNCTION_NAME,
      });

    when('[t0] the gateway asks as customer c1, and the body agrees', () => {
      then('the handler runs, and reads context.auth.claims', async () => {
        const token = await mint(CLAIMS_OF_CUSTOMER_ONE);
        const response = await scene.handler(
          genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
          ctx(),
        );
        expect(response).toEqual({ customerUuid: 'c1', exid: EXID });
        expect(response).toMatchSnapshot();
      });
    });

    when('[t1] the body names no caller, and the claims parse', () => {
      then(
        'the handler runs, with the caller read from the claims alone',
        async () => {
          const token = await mint(CLAIMS_OF_CUSTOMER_ONE);
          const response = await scene.handler(
            genFrame({ event: EVENT_OF_NO_CALLER, token }) as never,
            ctx(),
          );
          expect(response).toEqual({ customerUuid: 'c1', exid: EXID });
        },
      );
    });

    when(
      '[t2] the gateway signs a provider, and the body names no caller',
      () => {
        then('the handler runs, with a provider caller', async () => {
          const token = await mint({ as: 'provider' });
          const response = await scene.handler(
            genFrame({ event: EVENT_OF_NO_CALLER, token }) as never,
            ctx(),
          );
          expect(response).toEqual({ customerUuid: null, exid: EXID });
        });
      },
    );

    when('[t3] the gateway signs an anonymous caller', () => {
      then(
        'the handler runs: a served call always carries a signature',
        async () => {
          const token = await mint({ as: 'anonymous' });
          const response = await scene.handler(
            genFrame({ event: EVENT_OF_NO_CALLER, token }) as never,
            ctx(),
          );
          expect(response).toEqual({ customerUuid: null, exid: EXID });
        },
      );
    });
  });

  given('[case2] a token that fails to verify', () => {
    const scene = useBeforeAll(genScene);
    const run = (input: { token: string; event?: unknown }) =>
      scene.handler(
        genFrame({
          event: input.event ?? EVENT_OF_CUSTOMER_ONE,
          token: input.token,
        }) as never,
        ctx(),
      );
    const mint = (input: {
      now?: IsoTimeStamp;
      audience?: string;
      signer?: LambdaAuthSigner;
      claims?: object;
    }) =>
      asLambdaAuthToken({
        claims: input.claims ?? CLAIMS_OF_CUSTOMER_ONE,
        signer: input.signer ?? scene.pair.signer,
        audience: input.audience ?? FUNCTION_NAME,
        now: input.now,
      });

    when(
      '[t0] the token is signed by a key the endpoint does not trust',
      () => {
        then(
          'it is refused as forged, and the response carries no token',
          async () => {
            const stranger = await genLambdaAuthKeyPairForTest({
              issuer: scene.pair.signer.issuer,
              kid: scene.pair.signer.kid,
            });
            const token = await mint({ signer: stranger.signer });
            const refusal = getRefusal({ response: await run({ token }) });
            // the wire names the class every endpoint's caller fault names; the reason rides in details
            expect(refusal.class).toEqual('ConstraintError');
            expect(refusal.message).toContain('LambdaAuthRefusedError');
            expect(refusal.message).toContain('auth refused: forged');
            expect(refusal.details.reason).toEqual('forged');
            expect(JSON.stringify(refusal)).not.toContain(token);
          },
        );
      },
    );

    when('[t1] the token names an issuer the endpoint does not trust', () => {
      then('it is refused as forged', async () => {
        const stranger = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-other',
        });
        const token = await mint({ signer: stranger.signer });
        const refusal = getRefusal({ response: await run({ token }) });
        expect(refusal.details.reason).toEqual('forged');
      });
    });

    when('[t2] the token is long past its exp', () => {
      then('it is refused as expired', async () => {
        const token = await mint({ now: getStampFromNow({ seconds: -600 }) });
        const refusal = getRefusal({ response: await run({ token }) });
        expect(refusal.details.reason).toEqual('expired');
        expect(refusal.details.skew).toEqual('PT5S');
      });
    });

    when('[t3] the token is 3s past exp, inside the skew', () => {
      then('the handler runs', async () => {
        const token = await mint({ now: getStampFromNow({ seconds: -63 }) });
        expect(await run({ token })).toEqual({
          customerUuid: 'c1',
          exid: EXID,
        });
      });
    });

    when('[t4] the token is 6s past exp, outside the skew', () => {
      then('it is refused as expired', async () => {
        const token = await mint({ now: getStampFromNow({ seconds: -66 }) });
        const refusal = getRefusal({ response: await run({ token }) });
        expect(refusal.details.reason).toEqual('expired');
      });
    });

    when('[t5] the token is valid from 3s ahead, inside the skew', () => {
      then('the handler runs', async () => {
        const token = await mint({ now: getStampFromNow({ seconds: 3 }) });
        expect(await run({ token })).toEqual({
          customerUuid: 'c1',
          exid: EXID,
        });
      });
    });

    when('[t6] the token is valid from 8s ahead, outside the skew', () => {
      then(
        'it is refused as early, and the hint names the signer clock',
        async () => {
          const token = await mint({ now: getStampFromNow({ seconds: 8 }) });
          const refusal = getRefusal({ response: await run({ token }) });
          expect(refusal.details.reason).toEqual('early');
          expect(refusal.details.hint).toContain("signer's clock");
        },
      );
    });

    when('[t7] the token is minted for another function', () => {
      then('it is refused as audience, and names both functions', async () => {
        const token = await mint({ audience: 'svc-jobs-prod-updateJob' });
        const refusal = getRefusal({ response: await run({ token }) });
        expect(refusal.details.reason).toEqual('audience');
        expect(refusal.details.audienceExpected).toEqual(FUNCTION_NAME);
        expect(refusal.details.audienceFound).toEqual(
          'svc-jobs-prod-updateJob',
        );
      });
    });

    when('[t8] the claims do not fit the endpoint schema', () => {
      then('it is refused as claims, with the issue path', async () => {
        const token = await mint({ claims: { as: 'admin' } });
        const refusal = getRefusal({ response: await run({ token }) });
        expect(refusal.details.reason).toEqual('claims');
        expect(refusal.details.issues[0].path).toEqual('claims.as');
        expect(JSON.stringify(refusal)).not.toContain('admin');
      });
    });

    when('[t9] the body names a customer the claims contradict', () => {
      then(
        'it is refused as contradicted, with no uuid in the response',
        async () => {
          const token = await mint({});
          const refusal = getRefusal({
            response: await run({
              token,
              event: { ...EVENT_OF_CUSTOMER_ONE, for: { customerUuid: 'c2' } },
            }),
          });
          expect(refusal.details.reason).toEqual('contradicted');
          expect(JSON.stringify(refusal)).not.toContain('c2');
          expect(JSON.stringify(refusal)).not.toContain('c1');
        },
      );
    });

    when('[t10] the token is not a jwt', () => {
      then(
        'it is refused as malformed, for a short string and a three-part junk',
        async () => {
          for (const token of ['nope', 'a.b.c']) {
            const refusal = getRefusal({ response: await run({ token }) });
            expect(refusal.details.reason).toEqual('malformed');
            expect(refusal.details.tokenLength).toEqual(token.length);
          }
        },
      );
    });

    when('[t11] the header names alg none', () => {
      then(
        'it is refused as forged, since the algorithm is pinned',
        async () => {
          const good = await mint({});
          const [, body] = good.split('.');
          const header = Buffer.from(
            JSON.stringify({
              alg: 'none',
              typ: 'JWT',
              kid: scene.pair.signer.kid,
            }),
          ).toString('base64url');
          const refusal = getRefusal({
            response: await run({ token: `${header}.${body}.AAAA` }),
          });
          expect(refusal.details.reason).toEqual('forged');
        },
      );
    });

    when('[t12] the signature is replaced with junk', () => {
      then('it is refused as forged', async () => {
        const good = await mint({});
        const [header, body] = good.split('.');
        const refusal = getRefusal({
          response: await run({ token: `${header}.${body}.AAAA` }),
        });
        expect(refusal.details.reason).toEqual('forged');
      });
    });
  });

  given('[case3] a request that carries no token', () => {
    const scene = useBeforeAll(genScene);

    when('[t0] a contemp caller sends the two-key frame', () => {
      then('it is refused as absent, in the contemp body', async () => {
        const response = await scene.handler(
          genFrame({ event: EVENT_OF_CUSTOMER_ONE }) as never,
          ctx(),
        );
        const refusal = getRefusal({ response });
        expect(refusal.details.reason).toEqual('absent');
        expect(refusal.details.dialect).toEqual('contemp');
      });
    });

    when('[t1] an ancient caller sends a flat body', () => {
      then('it is refused as absent, in the ancient body', async () => {
        const response = (await scene.handler(
          EVENT_OF_CUSTOMER_ONE as never,
          ctx(),
        )) as unknown as {
          errorMessage: string;
          errorType: string;
          details: any;
        };
        expect(response.errorType).toEqual('BadRequestError');
        expect(response.errorMessage).toContain('auth refused: absent');
        expect(response.details.reason).toEqual('absent');
        expect(response.details.dialect).toEqual('ancient');
      });
    });
  });

  given('[case4] a trust list that rotates, and a second issuer', () => {
    when(
      '[t0] the list names an old and a new key of one issuer, and a second issuer',
      () => {
        then('a token from each entry verifies', async () => {
          const old = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-11',
          });
          const fresh = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-12',
          });
          const suite = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-jobs-acceptance',
          });
          const handler = genAuthedEndpoint({
            trust: [old.entry, fresh.entry, suite.entry],
          });
          for (const pair of [old, fresh, suite]) {
            const token = await asLambdaAuthToken({
              claims: CLAIMS_OF_CUSTOMER_ONE,
              signer: pair.signer,
              audience: FUNCTION_NAME,
            });
            const response = await handler(
              genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
              ctx(),
            );
            expect(response).toEqual({ customerUuid: 'c1', exid: EXID });
          }
        });
      },
    );
  });

  given('[case5] a trust key the endpoint cannot use', () => {
    when('[t0] the getter fails, then the key is set', () => {
      then(
        'the first call is a malfunction, and the fix lands at the next call',
        async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          // .note = deliberate mutation — the key getter counts its own reads, to fail the first
          let reads = 0;
          const handler = genAuthedEndpoint({
            trust: [
              {
                ...pair.entry,
                key: async () => {
                  reads += 1;
                  if (reads === 1) throw new Error('ParameterNotFound');
                  return pair.entry.key as string;
                },
              },
            ],
          });
          const token = await asLambdaAuthToken({
            claims: CLAIMS_OF_CUSTOMER_ONE,
            signer: pair.signer,
            audience: FUNCTION_NAME,
          });
          const call = () =>
            handler(
              genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
              ctx(),
            );

          const error = await getError(call());
          expect(error.message).toContain('auth trust key unreadable');
          expect((error as any).metadata.cause.message).toContain(
            'ParameterNotFound',
          );

          // a failed read is never cached, so the fix lands with no redeploy
          expect(await call()).toEqual({ customerUuid: 'c1', exid: EXID });

          // and a good read is cached for the container
          await call();
          expect(reads).toEqual(2);
        },
      );
    });

    when('[t1] the key is not a parseable public key', () => {
      then('it is a malfunction, never a forged token', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        const handler = genAuthedEndpoint({
          trust: [{ ...pair.entry, key: 'not a pem' }],
        });
        const token = await asLambdaAuthToken({
          claims: CLAIMS_OF_CUSTOMER_ONE,
          signer: pair.signer,
          audience: FUNCTION_NAME,
        });
        const error = await getError(
          handler(
            genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
            ctx(),
          ),
        );
        expect(error.message).toContain('auth trust key unparseable');
      });
    });

    when(
      '[t2] a trust entry ships ahead of its key, beside a healthy entry',
      () => {
        const scene = useBeforeAll(async () => {
          const pairHealthy = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-11',
          });
          const pairAhead = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
            kid: 'svc-gateway.2026-12',
          });
          const handler = genAuthedEndpoint({
            trust: [
              pairHealthy.entry,
              {
                ...pairAhead.entry,
                key: async () => {
                  throw new Error('ParameterNotFound');
                },
              },
            ],
          });
          return { pairHealthy, pairAhead, handler };
        });

        then(
          'a token that names the healthy entry passes, so a rotation causes no outage',
          async () => {
            const token = await asLambdaAuthToken({
              claims: CLAIMS_OF_CUSTOMER_ONE,
              signer: scene.pairHealthy.signer,
              audience: FUNCTION_NAME,
            });
            const response = await scene.handler(
              genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
              ctx(),
            );
            expect(response).toEqual({ customerUuid: 'c1', exid: EXID });
          },
        );

        then(
          'a request with no token is refused absent, not a malfunction',
          async () => {
            const response = await scene.handler(
              genFrame({ event: EVENT_OF_CUSTOMER_ONE }) as never,
              ctx(),
            );
            expect(getRefusal({ response }).details.reason).toEqual('absent');
          },
        );

        then(
          'only a token that names the unreadable entry is a malfunction',
          async () => {
            const token = await asLambdaAuthToken({
              claims: CLAIMS_OF_CUSTOMER_ONE,
              signer: scene.pairAhead.signer,
              audience: FUNCTION_NAME,
            });
            const error = await getError(
              scene.handler(
                genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
                ctx(),
              ),
            );
            expect(error.message).toContain('auth trust key unreadable');
          },
        );
      },
    );
  });

  given('[case6] an endpoint that declares no auth', () => {
    when('[t0] a caller sends a frame that carries a token', () => {
      then(
        'the frame unwraps, the token is ignored, and the handler runs',
        async () => {
          const pair = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const token = await asLambdaAuthToken({
            claims: CLAIMS_OF_CUSTOMER_ONE,
            signer: pair.signer,
            audience: FUNCTION_NAME,
          });
          const response = await genPlainEndpoint()(
            genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
            ctx(),
          );
          expect(response).toEqual({ ok: true });
        },
      );
    });

    when('[t1] an ancient caller sends a flat body', () => {
      then('it reaches the handler as today', async () => {
        const response = await genPlainEndpoint()(
          EVENT_OF_CUSTOMER_ONE as never,
          ctx(),
        );
        expect(response).toEqual({ ok: true });
      });
    });
  });

  given('[case7] an endpoint whose handler counts its calls', () => {
    const scene = useBeforeAll(async () => {
      const pair = await genLambdaAuthKeyPairForTest({
        issuer: 'svc-gateway',
      });
      // .note = deliberate mutation — `calls` is a `const` box the handler fills from inside
      const calls = { count: 0 };
      const handler = genLambdaEndpoint.forAsk({
        schema: { input: schemaOfInput, output: schemaOfOutput },
        auth: {
          trust: [pair.entry],
          claims: schemaOfClaims,
          covers: ({ payload, claims }) =>
            !payload.for || payload.for.customerUuid === claims.customerUuid,
        },
        invoke: async () => {
          calls.count += 1;
          return { customerUuid: null, exid: null };
        },
      });
      return { pair, calls, handler };
    });

    when(
      '[t0] a request with no token, a forged token, and a body that contradicts the claims each arrive',
      () => {
        then('the handler never ran', async () => {
          const stranger = await genLambdaAuthKeyPairForTest({
            issuer: 'svc-gateway',
          });
          const mint = (input: { signer: LambdaAuthSigner; claims: object }) =>
            asLambdaAuthToken({ ...input, audience: FUNCTION_NAME });
          const forged = await mint({
            signer: stranger.signer,
            claims: CLAIMS_OF_CUSTOMER_ONE,
          });
          const contradicted = await mint({
            signer: scene.pair.signer,
            claims: { as: 'customer', customerUuid: 'c2' },
          });
          await scene.handler(
            genFrame({ event: EVENT_OF_CUSTOMER_ONE }) as never,
            ctx(),
          );
          await scene.handler(
            genFrame({ event: EVENT_OF_CUSTOMER_ONE, token: forged }) as never,
            ctx(),
          );
          await scene.handler(
            genFrame({
              event: EVENT_OF_CUSTOMER_ONE,
              token: contradicted,
            }) as never,
            ctx(),
          );
          expect(scene.calls.count).toEqual(0);
        });
      },
    );

    when('[t1] a valid call arrives', () => {
      then('the handler ran exactly once', async () => {
        const token = await asLambdaAuthToken({
          claims: CLAIMS_OF_CUSTOMER_ONE,
          signer: scene.pair.signer,
          audience: FUNCTION_NAME,
        });
        await scene.handler(
          genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
          ctx(),
        );
        expect(scene.calls.count).toEqual(1);
      });
    });
  });

  given(
    '[case9] an auth endpoint in prep, asked to introspect with no token',
    () => {
      // .note = deliberate mutation — `calls` is a `const` box the handler fills from inside
      const calls = { count: 0 };
      const scene = useBeforeAll(async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
        });
        const handler = genLambdaEndpoint.forAsk(
          {
            schema: { input: schemaOfInput, output: schemaOfOutput },
            auth: {
              trust: [pair.entry],
              claims: schemaOfClaims,
              covers: () => true,
            },
            invoke: async () => {
              calls.count += 1;
              return { customerUuid: null, exid: null };
            },
          },
          { env: { access: 'prep' } },
        );
        return { handler };
      });

      when('[t0] the request is { introspect: schema }', () => {
        then(
          'it answers the schema, since introspection serves the published face and runs no handler',
          async () => {
            const response = (await scene.handler(
              { introspect: 'schema' } as never,
              ctx(),
            )) as unknown as { input: { type: string } };
            expect(response.input.type).toEqual('object');
            expect(calls.count).toEqual(0);
          },
        );
      });
    },
  );

  given('[case10] a handler that reads the raw invoke it was sent', () => {
    const scene = useBeforeAll(async () => {
      const pair = await genLambdaAuthKeyPairForTest({ issuer: 'svc-gateway' });
      const handler = genLambdaEndpoint.forAsk({
        schema: {
          input: schemaOfInput,
          output: z.object({ raw: z.unknown() }),
        },
        auth: {
          trust: [pair.entry],
          claims: schemaOfClaims,
          covers: () => true,
        },
        invoke: async ({ event }) => ({ raw: event._.raw }),
      });
      return { pair, handler };
    });

    when('[t0] a signed frame arrives', () => {
      then(
        'the raw invoke keeps the event and the trail, and carries no live token',
        async () => {
          const token = await asLambdaAuthToken({
            claims: CLAIMS_OF_CUSTOMER_ONE,
            signer: scene.pair.signer,
            audience: FUNCTION_NAME,
          });
          const response = (await scene.handler(
            genFrame({ event: EVENT_OF_CUSTOMER_ONE, token }) as never,
            ctx(),
          )) as { raw: unknown };
          expect(response.raw).toEqual({
            event: EVENT_OF_CUSTOMER_ONE,
            trail: { exid: EXID },
          });
          expect(JSON.stringify(response)).not.toContain(token);
        },
      );
    });
  });

  given(
    '[case11] a handler reads context.auth on an endpoint with no auth',
    () => {
      when('[t0] the endpoint is declared', () => {
        then(
          'it fails to compile, so no caller is read from absent claims',
          () => {
            const handler = genLambdaEndpoint.forAsk({
              schema: {
                input: schemaOfInput,
                output: z.object({ ok: z.boolean() }),
              },
              // @ts-expect-error the claims type comes from `auth` alone, so a handler cannot assume it
              invoke: async (
                _input,
                context: { auth: { claims: { as: string } } },
              ) => ({ ok: context.auth.claims.as === 'customer' }),
            });
            expect(typeof handler).toEqual('function');
          },
        );
      });
    },
  );

  given('[case8] an endpoint author declares auth with no covers', () => {
    when('[t0] the declaration is written', () => {
      then(
        'it fails to compile, so a body check is never skipped by accident',
        () => {
          // @ts-expect-error covers is required whenever auth is declared
          const auth: LambdaAuthEndpoint<unknown, unknown> = {
            trust: [],
            claims: schemaOfClaims,
          };
          expect(auth.trust).toEqual([]);
        },
      );
    });
  });
});
