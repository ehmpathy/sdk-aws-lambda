/**
 * .what = the caller side of the auth context journey, through the public api alone
 * .why = a gateway passes claims and a signer to `askLambdaEndpoint`; the endpoint reads the caller from
 *        the verified claims. this drives the real aws lambda client over real http, against a local
 *        server that speaks the invoke api and hands each payload to the real endpoint, so no fake client
 *        stands in for aws and the token crosses a real wire
 */
import { LambdaClient } from '@aws-sdk/client-lambda';
import { genContextLogTrail } from 'sdk-logs';
import { getError, given, then, useBeforeAll, useThen, when } from 'test-fns';
import { z } from 'zod';

import { createServer, type Server } from 'node:http';
import {
  askLambdaEndpoint,
  asLambdaContext,
  genLambdaAuthKeyPairForTest,
  genLambdaEndpoint,
} from '../src/index';

const WHICH = { service: 'svc-jobs', function: 'getJob' };

/**
 * .what = what a gateway engineer meets when an ask is refused, with the bytes that vary by run masked
 * .why = the whole class and message are snapshotted, so a reworded hint or a changed class shows in a diff
 */
const asRefusalMet = (error: Error): { class: string; message: string } => ({
  class: error.constructor.name,
  message: error.message
    .replace(/"tokenLength": \d+/g, '"tokenLength": "<masked>"')
    .replace(/exid:[0-9a-f-]+/g, 'exid:<masked>'),
});

/**
 * .what = a local server that speaks the lambda invoke api, and hands each payload to a handler
 * .why = the aws client signs and sends a real http request; the server reads the function name off the
 *        url the way aws does, so the audience a token binds is the name the endpoint reads as its own
 */
const genInvokeServer = async <TFrame>(input: {
  handler: (payload: TFrame, functionName: string) => Promise<unknown>;
}): Promise<{ server: Server; url: string }> => {
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const functionName = decodeURIComponent(
        (request.url ?? '').split('/functions/')[1]?.split('/')[0] ?? '',
      );
      const payload: TFrame = JSON.parse(Buffer.concat(chunks).toString());
      input
        .handler(payload, functionName)
        .then((answer) => {
          response.writeHead(200, { 'content-type': 'application/json' });
          response.end(JSON.stringify(answer));
        })
        .catch((error: Error) => {
          response.writeHead(200, {
            'content-type': 'application/json',
            'x-amz-function-error': 'Unhandled',
          });
          response.end(
            JSON.stringify({
              errorType: error.constructor.name,
              errorMessage: error.message,
            }),
          );
        });
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('the invoke server bound no port');
  return { server, url: `http://127.0.0.1:${address.port}` };
};

describe('user journey: a gateway asks an endpoint, and the endpoint reads its caller from signed claims', () => {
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
      const endpoint = genLambdaEndpoint.forAsk({
        schema: {
          input: z.object({
            job: z.string(),
            for: z.object({ customerUuid: z.string() }).optional(),
          }),
          output: z.object({ customerUuid: z.string() }),
        },
        auth: {
          trust: [pair.entry],
          claims: z.object({ customerUuid: z.string() }),
          covers: ({ payload, claims }) =>
            !payload.for || payload.for.customerUuid === claims.customerUuid,
        },
        invoke: async (_input, { auth }) => ({
          customerUuid: auth.claims.customerUuid,
        }),
      });
      const { server, url } = await genInvokeServer<
        Parameters<typeof endpoint>[0]
      >({
        handler: (payload, functionName) =>
          endpoint(payload, asLambdaContext({ functionName })),
      });
      const sdk = new LambdaClient({
        region: 'us-east-1',
        endpoint: url,
        credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
      });
      return { pair, stranger, server, sdk };
    });

    afterAll(async () => {
      scene.sdk.destroy();
      await new Promise((done) => scene.server.close(done));
    });

    const genContext = () => ({
      ...genContextLogTrail({ trail: null, env: null }),
      env: { access: 'prod' as const },
      aws: { lambda: { sdk: scene.sdk } },
    });

    when('[t0] the gateway signs claims for customer c1', () => {
      const result = useThen('the ask runs', async () =>
        askLambdaEndpoint(
          { which: WHICH, event: { job: 'j1' } },
          {
            ...genContext(),
            auth: {
              claims: { customerUuid: 'c1' },
              signer: scene.pair.signer,
            },
          },
        ),
      );

      then('the endpoint reads the caller from the verified claims', () => {
        expect(result).toEqual({ customerUuid: 'c1' });
        expect(result).toMatchSnapshot();
      });
    });

    when('[t1] a stranger signs with a key the endpoint does not trust', () => {
      const met = useThen('the ask is refused', async () =>
        asRefusalMet(
          await getError(
            askLambdaEndpoint(
              { which: WHICH, event: { job: 'j1' } },
              {
                ...genContext(),
                auth: {
                  claims: { customerUuid: 'c1' },
                  signer: scene.stranger.signer,
                },
              },
            ),
          ),
        ),
      );

      then('the caller meets a refusal that names forged', () => {
        expect(met.message).toContain('auth refused: forged');
        expect(met).toMatchSnapshot();
      });
    });

    when('[t2] the gateway passes no signer', () => {
      const met = useThen('the ask is refused', async () =>
        asRefusalMet(
          await getError(
            askLambdaEndpoint(
              { which: WHICH, event: { job: 'j1' } },
              genContext(),
            ),
          ),
        ),
      );

      then('the caller meets a refusal that names absent', () => {
        expect(met).toMatchSnapshot();
      });
    });

    when(
      '[t3] the gateway signs customer c1, and the body names customer c2',
      () => {
        const met = useThen('the ask is refused', async () =>
          asRefusalMet(
            await getError(
              askLambdaEndpoint(
                {
                  which: WHICH,
                  event: { job: 'j1', for: { customerUuid: 'c2' } },
                },
                {
                  ...genContext(),
                  auth: {
                    claims: { customerUuid: 'c1' },
                    signer: scene.pair.signer,
                  },
                },
              ),
            ),
          ),
        );

        then(
          'the claims win, and the caller meets a refusal that names contradicted',
          () => {
            expect(met).toMatchSnapshot();
          },
        );
      },
    );

    when('[t4] the gateway signs claims that break the endpoint schema', () => {
      const met = useThen('the ask is refused', async () =>
        asRefusalMet(
          await getError(
            askLambdaEndpoint(
              { which: WHICH, event: { job: 'j1' } },
              {
                ...genContext(),
                auth: {
                  claims: { customerUuid: 7 },
                  signer: scene.pair.signer,
                },
              },
            ),
          ),
        ),
      );

      then('the caller meets a refusal that names claims', () => {
        expect(met).toMatchSnapshot();
      });
    });
  });

  given(
    '[case2] an endpoint that reads another function as its own name',
    () => {
      const scene = useBeforeAll(async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-gateway',
          kid: 'svc-gateway.2026-12',
        });
        const endpoint = genLambdaEndpoint.forAsk({
          schema: {
            input: z.object({ job: z.string() }),
            output: z.object({ ok: z.boolean() }),
          },
          auth: {
            trust: [pair.entry],
            claims: z.object({ customerUuid: z.string() }),
            covers: () => true,
          },
          invoke: async () => ({ ok: true }),
        });
        const { server, url } = await genInvokeServer<
          Parameters<typeof endpoint>[0]
        >({
          // the server reports a name that is not the one the caller asked for
          handler: (payload) =>
            endpoint(
              payload,
              asLambdaContext({ functionName: 'svc-other-prod-getJob' }),
            ),
        });
        const sdk = new LambdaClient({
          region: 'us-east-1',
          endpoint: url,
          credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
        });
        return { pair, server, sdk };
      });

      afterAll(async () => {
        scene.sdk.destroy();
        await new Promise((done) => scene.server.close(done));
      });

      when('[t0] the gateway signs a token for the function it asked', () => {
        const met = useThen('the ask is refused', async () =>
          asRefusalMet(
            await getError(
              askLambdaEndpoint(
                { which: WHICH, event: { job: 'j1' } },
                {
                  ...genContextLogTrail({ trail: null, env: null }),
                  env: { access: 'prod' as const },
                  aws: { lambda: { sdk: scene.sdk } },
                  auth: {
                    claims: { customerUuid: 'c1' },
                    signer: scene.pair.signer,
                  },
                },
              ),
            ),
          ),
        );

        then(
          'the token binds the asked function, so a function that reads another name as its own refuses it for audience',
          () => {
            expect(met.message).toContain('auth refused: audience');
            expect(met).toMatchSnapshot();
          },
        );
      });
    },
  );
});
