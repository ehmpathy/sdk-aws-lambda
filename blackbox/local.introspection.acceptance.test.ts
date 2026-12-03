/**
 * .what = acceptance tests for runtime schema introspection
 * .why = verifies end-to-end introspection behavior via public contract
 */

import type { LambdaClient } from '@aws-sdk/client-lambda';
import type { Context } from 'aws-lambda';
import { DomainEntity } from 'domain-objects';
import { genContextLogTrail } from 'sdk-logs';
import { getError, given, then, useThen, when } from 'test-fns';
import { z } from 'zod';

const { log } = genContextLogTrail({ trail: null, env: null });

import { asParsedResponseBody } from '../src/.test.assets/asParsedResponseBody';
import { createInProcessLambdaHarness } from '../src/.test.assets/createInProcessLambdaHarness';
import {
  asApiGatewayResponseSchema,
  asLambdaEndpointOutput,
  genIntrospectionMiddleware,
  genLambdaEndpoint,
  getAllLambdaContracts,
  getAllLambdaFunctionsByPrefix,
  getOneLambdaContract,
  type LambdaEndpointSchema,
  LambdaFunctionNotFoundError,
  LambdaIntrospectionBlockedError,
  LambdaIntrospectionNotSupportedError,
  runLambdaEndpoint,
} from '../src/index';

/**
 * .mock = in-process lambda transport (createInProcessLambdaHarness)
 *   .rule = rule.forbid.acceptance.mocks
 *   .scope = the caller-contract cases below (getOneLambdaContract /
 *            getAllLambdaContracts via harness)
 * .why = these cases verify caller-side introspection orchestration against the
 *        aws lambda runtime error surface; the harness runs the REAL
 *        genLambdaEndpoint handlers and only fakes the sdk transport (send), so
 *        behavior is exercised end-to-end without a deploy per case. a real
 *        lambda per permutation would make this fast contract suite slow and
 *        flaky.
 * .real = the positive round-trip and error contracts are verified against real
 *        deployed lambdas in blackbox/deployed.introspection.acceptance.test.ts
 *        and against real aws in
 *        src/domain.operations/getOneLambdaContract/getOneLambdaContract.integration.test.ts
 *        and getAllLambdaContracts/getAllLambdaContracts.integration.test.ts
 */

const mockContext = {
  functionName: 'test',
  awsRequestId: 'req-123',
  functionVersion: '1',
  invokedFunctionArn: 'arn:aws:lambda:us-east-1:123:function:test',
  memoryLimitInMB: '128',
  logGroupName: '/aws/lambda/test',
  logStreamName: 'stream',
  getRemainingTimeInMillis: () => 30000,
  done: () => {},
  fail: () => {},
  succeed: () => {},
  callbackWaitsForEmptyEventLoop: true,
} as Context;

describe('introspection', () => {
  given('[case1] contract discovery exports', () => {
    when('[t0] imports evaluated', () => {
      then('genIntrospectionMiddleware should be callable', () => {
        expect(typeof genIntrospectionMiddleware).toBe('function');
      });

      then('getAllLambdaContracts should be callable', () => {
        expect(typeof getAllLambdaContracts).toBe('function');
      });

      then('getAllLambdaFunctionsByPrefix should be callable', () => {
        expect(typeof getAllLambdaFunctionsByPrefix).toBe('function');
      });

      then('getOneLambdaContract should be callable', () => {
        expect(typeof getOneLambdaContract).toBe('function');
      });
    });
  });

  given('[case2] genLambdaEndpoint with introspection in prep env', () => {
    const schema = {
      input: z.object({ name: z.string() }),
      output: z.object({ salute: z.string() }),
    };

    const handler = genLambdaEndpoint.forAsk(
      {
        schema,
        invoke: async ({ payload }) => ({
          salute: `Hello, ${payload.name}!`,
        }),
      },
      { env: { access: 'prep' } },
    );

    when('[t0] invoked with introspect payload', () => {
      const result = useThen('handler returns schema', async () =>
        runLambdaEndpoint.onReferenced({
          handler,
          event: { introspect: 'schema' } as any,
        }),
      ) as unknown as LambdaEndpointSchema;

      then('returns input schema', () => {
        expect(result.input).toBeDefined();
        expect(result.input.type).toBe('object');
        expect(result.input.properties).toHaveProperty('name');
      });

      then('returns output schema', () => {
        expect(result.output).toBeDefined();
        expect(result.output.type).toBe('object');
        expect(result.output.properties).toHaveProperty('salute');
      });

      then('result matches snapshot', () => {
        // explicit assertion ensures shape check before snapshot
        expect(result.input).toBeDefined();
        expect(result.output).toBeDefined();
        expect(result).toMatchSnapshot();
      });
    });

    when('[t1] invoked with normal payload', () => {
      const result = useThen('handler processes request', async () =>
        asLambdaEndpointOutput(
          await runLambdaEndpoint.onReferenced({
            handler,
            event: { name: 'World' },
          }),
        ),
      );

      then('returns salute', () => {
        expect(result.salute).toBe('Hello, World!');
      });

      then('the journey output matches snapshot', () => {
        expect(result).toMatchSnapshot();
      });
    });
  });

  given(
    '[case3] genLambdaEndpoint with introspection in prod env (ancient caller)',
    () => {
      const schema = {
        input: z.object({ name: z.string() }),
        output: z.object({ salute: z.string() }),
      };

      const handler = genLambdaEndpoint.forAsk(
        {
          schema,
          invoke: async ({ payload }) => ({
            salute: `Hello, ${payload.name}!`,
          }),
        },
        { env: { access: 'prod' } },
      );

      when('[t0] invoked with introspect payload (flat/ancient format)', () => {
        // note: ConstraintError is returned as response, not thrown
        //       per invariant.badrequesterror-not-lambda-error
        // note: ancient callers receive BadRequestError for backwards compat
        const result = useThen('handler returns error response', async () =>
          handler({ introspect: 'schema' } as any, mockContext),
        );

        then('response contains constraint error message', () => {
          expect(result).toHaveProperty('errorMessage');
          expect((result as any).errorMessage).toContain(
            'introspection is only available in prep environment',
          );
        });

        then('response has BadRequestError for ancient caller compat', () => {
          expect((result as any).errorType).toBe('BadRequestError');
        });

        then('result matches snapshot', () => {
          // explicit assertion ensures shape check before snapshot
          expect(result).toHaveProperty('errorMessage');
          expect(result).toMatchSnapshot();
        });
      });
    },
  );

  given(
    '[case3b] genLambdaEndpoint with introspection in prod env (contemp caller)',
    () => {
      const schema = {
        input: z.object({ name: z.string() }),
        output: z.object({ salute: z.string() }),
      };

      const handler = genLambdaEndpoint.forAsk(
        {
          schema,
          invoke: async ({ payload }) => ({
            salute: `Hello, ${payload.name}!`,
          }),
        },
        { env: { access: 'prod' } },
      );

      when(
        '[t0] invoked with introspect payload (wrapped/contemp format)',
        () => {
          // contemp callers send { event, trail } wrapper
          // they should receive ConstraintError (not BadRequestError)
          const result = useThen('handler returns error response', async () =>
            handler(
              {
                event: { introspect: 'schema' },
                trail: { exid: 'test-exid' },
              } as any,
              mockContext,
            ),
          );

          then('response contains constraint error message', () => {
            expect(result).toHaveProperty('error');
            expect((result as any).error.message).toContain(
              'introspection is only available in prep environment',
            );
          });

          then('response has ConstraintError for contemp caller', () => {
            expect((result as any).error.class).toBe('ConstraintError');
          });

          then('result matches snapshot', () => {
            expect(result).toHaveProperty('error');
            expect(result).toMatchSnapshot();
          });
        },
      );
    },
  );

  given('[case4] genLambdaEndpoint without env config (ancient caller)', () => {
    const schema = {
      input: z.object({ name: z.string() }),
      output: z.object({ salute: z.string() }),
    };

    const handler = genLambdaEndpoint.forAsk({
      schema,
      // no env config
      invoke: async ({ payload }) => ({
        salute: `Hello, ${payload.name}!`,
      }),
    });

    when('[t0] invoked with introspect payload (flat/ancient format)', () => {
      // note: ConstraintError is returned as response, not thrown
      //       per invariant.badrequesterror-not-lambda-error
      // note: ancient callers receive BadRequestError for backwards compat
      const result = useThen('handler returns error response', async () =>
        handler({ introspect: 'schema' } as any, mockContext),
      );

      then('response contains env not provided message', () => {
        expect(result).toHaveProperty('errorMessage');
        expect((result as any).errorMessage).toContain('env was not provided');
      });

      then('response has BadRequestError for ancient caller compat', () => {
        expect((result as any).errorType).toBe('BadRequestError');
      });

      then('result matches snapshot', () => {
        // explicit assertion ensures shape check before snapshot
        expect(result).toHaveProperty('errorMessage');
        expect(result).toMatchSnapshot();
      });
    });
  });

  given(
    '[case4b] genLambdaEndpoint without env config (contemp caller)',
    () => {
      const schema = {
        input: z.object({ name: z.string() }),
        output: z.object({ salute: z.string() }),
      };

      const handler = genLambdaEndpoint.forAsk({
        schema,
        // no env config
        invoke: async ({ payload }) => ({
          salute: `Hello, ${payload.name}!`,
        }),
      });

      when(
        '[t0] invoked with introspect payload (wrapped/contemp format)',
        () => {
          // contemp callers send { event, trail } wrapper
          // they should receive ConstraintError (not BadRequestError)
          const result = useThen('handler returns error response', async () =>
            handler(
              {
                event: { introspect: 'schema' },
                trail: { exid: 'test-exid' },
              } as any,
              mockContext,
            ),
          );

          then('response contains env not provided message', () => {
            expect(result).toHaveProperty('error');
            expect((result as any).error.message).toContain(
              'env was not provided',
            );
          });

          then('response has ConstraintError for contemp caller', () => {
            expect((result as any).error.class).toBe('ConstraintError');
          });

          then('result matches snapshot', () => {
            expect(result).toHaveProperty('error');
            expect(result).toMatchSnapshot();
          });
        },
      );
    },
  );

  given('[case5] forApiGateway with introspection in prep env', () => {
    const schema = {
      input: z.object({ payload: z.object({ data: z.string() }) }),
      output: asApiGatewayResponseSchema({
        payload: z.object({ success: z.boolean() }),
      }),
    };

    const handler = genLambdaEndpoint.forApiGateway(
      {
        schema,
        invoke: async () => ({ payload: { success: true } }),
      },
      { env: { access: 'prep' } },
    );

    when('[t0] invoked with introspect payload', () => {
      const mockEvent = {
        httpMethod: 'POST',
        path: '/test',
        body: JSON.stringify({ introspect: 'schema' }),
        headers: { 'Content-Type': 'application/json' },
        queryStringParameters: null,
        pathParameters: null,
        requestContext: { requestId: 'req-123' },
      };

      const result = useThen('handler returns API Gateway response', async () =>
        handler(mockEvent as any, mockContext),
      );

      then('returns 200 status', () => {
        expect(result.statusCode).toBe(200);
      });

      then('body contains schema', () => {
        const body = asParsedResponseBody({ response: result });
        expect(body.input).toBeDefined();
        expect(body.output).toBeDefined();
      });

      then('result matches snapshot', () => {
        /**
         * .what = the explicit assertion `rule.require.snapshots` pairs with every snapshot
         * .why THIS one = the two `then`s above already assert the status and the parsed body,
         *         so a third copy of either would verify what is verified and leave the
         *         snapshot's OWN reach unasserted. the snapshot's reach here is the WIRE form —
         *         the json-schema, serialized into `body` as a string — so that is what this
         *         assertion names (`rule.forbid.redundant-expensive-operations`)
         */
        expect(typeof result.body).toEqual('string');
        expect(result).toMatchSnapshot();
      });
    });
  });

  given('[case6] introspection with complex schema', () => {
    const schema = {
      input: z.object({
        user: z.object({
          id: z.string().uuid(),
          email: z.string().email(),
          roles: z.array(z.enum(['admin', 'user', 'guest'])),
        }),
        options: z
          .object({
            verbose: z.boolean().optional(),
            limit: z.number().int().min(1).max(100).default(10),
          })
          .optional(),
      }),
      output: z.object({
        result: z.discriminatedUnion('status', [
          z.object({
            status: z.literal('success'),
            data: z.array(z.string()),
          }),
          z.object({
            status: z.literal('error'),
            message: z.string(),
          }),
        ]),
      }),
    };

    const handler = genLambdaEndpoint.forAsk(
      {
        schema,
        invoke: async () => ({
          result: { status: 'success' as const, data: ['item1'] },
        }),
      },
      { env: { access: 'prep' } },
    );

    when('[t0] invoked with introspect payload', () => {
      const result = useThen('handler returns schema', async () =>
        runLambdaEndpoint.onReferenced({
          handler,
          event: { introspect: 'schema' } as any,
        }),
      ) as unknown as LambdaEndpointSchema;

      then('input schema captures nested structure', () => {
        const input = result.input as any;
        expect(input.properties.user).toBeDefined();
        expect(input.properties.user.properties.email).toBeDefined();
        expect(input.properties.user.properties.roles).toBeDefined();
      });

      then('output schema captures discriminated union', () => {
        const output = result.output as any;
        expect(output.properties.result).toBeDefined();
      });

      then('result matches snapshot', () => {
        // explicit assertion ensures shape check before snapshot
        expect(result.input).toBeDefined();
        expect(result.output).toBeDefined();
        expect(result).toMatchSnapshot();
      });
    });
  });

  given('[case7] introspection with async env config', () => {
    const schema = {
      input: z.object({ name: z.string() }),
      output: z.object({ salute: z.string() }),
    };

    const handler = genLambdaEndpoint.forAsk(
      {
        schema,
        invoke: async ({ payload }) => ({
          salute: `Hello, ${payload.name}!`,
        }),
      },
      { env: async () => ({ access: 'prep' as const }) },
    );

    when('[t0] invoked with introspect payload', () => {
      const result = useThen('handler returns schema', async () =>
        runLambdaEndpoint.onReferenced({
          handler,
          event: { introspect: 'schema' } as any,
        }),
      ) as unknown as LambdaEndpointSchema;

      then('returns input schema', () => {
        expect(result.input).toBeDefined();
      });

      then('returns output schema', () => {
        expect(result.output).toBeDefined();
      });

      then('result matches snapshot', () => {
        // explicit assertion ensures shape check before snapshot
        expect(result.input).toBeDefined();
        expect(result.output).toBeDefined();
        expect(result).toMatchSnapshot();
      });
    });
  });

  given('[case8] getOneLambdaContract via in-process harness', () => {
    // note: harness parses function name as {service}-{access}-{function}
    //       service follows svc-$noun pattern: svc-user-prep-getUser
    const schema = {
      input: z.object({
        userId: z.string().uuid(),
        include: z.array(z.enum(['profile', 'settings'])).optional(),
      }),
      output: z.object({
        user: z.object({
          id: z.string(),
          name: z.string(),
          email: z.string().email(),
        }),
        metadata: z.object({
          fetchedAt: z.string(),
        }),
      }),
    };

    const handler = genLambdaEndpoint.forAsk(
      {
        schema,
        invoke: async ({ payload }) => ({
          user: {
            id: payload.userId,
            name: 'Test User',
            email: 'test@example.com',
          },
          metadata: {
            fetchedAt: new Date(Date.UTC(2026, 5, 24, 12)).toISOString(),
          },
        }),
      },
      { env: { access: 'prep' } },
    );

    // harness routes function calls to registered handlers
    // key format: service -> function (harness parses {service}-{access}-{function})
    const { mockSend } = createInProcessLambdaHarness({
      'svc-user': { getUser: handler },
    });

    // create mock lambda sdk that uses harness
    const mockSdkLambda = { send: mockSend } as unknown as LambdaClient;

    when('[t0] getOneLambdaContract is called', () => {
      const result = useThen('returns schema', async () =>
        getOneLambdaContract(
          { which: { service: 'svc-user', function: 'getUser' } },
          {
            log,
            env: { access: 'prep' },
            aws: { lambda: { sdk: mockSdkLambda } },
          },
        ),
      );

      then('input schema has expected structure', () => {
        expect(result.input).toBeDefined();
        expect((result.input as any).properties).toHaveProperty('userId');
        expect((result.input as any).properties).toHaveProperty('include');
      });

      then('output schema has expected structure', () => {
        expect(result.output).toBeDefined();
        expect((result.output as any).properties).toHaveProperty('user');
        expect((result.output as any).properties).toHaveProperty('metadata');
      });

      then('result matches snapshot', () => {
        // explicit assertions before snapshot
        expect(result.input).toBeDefined();
        expect(result.output).toBeDefined();
        expect(result).toMatchSnapshot();
      });
    });
  });

  given(
    '[case9] getOneLambdaContract when introspection blocked in prod env',
    () => {
      // handler in prod env blocks introspection
      const handler = genLambdaEndpoint.forAsk(
        {
          schema: {
            input: z.object({ name: z.string() }),
            output: z.object({ salute: z.string() }),
          },
          invoke: async ({ payload }) => ({
            salute: `Hello, ${payload.name}!`,
          }),
        },
        { env: { access: 'prod' } },
      );

      // note: harness parses function name as {service}-{access}-{function}
      //       service follows svc-$noun pattern: svc-salute-prod-sayHello
      const { mockSend } = createInProcessLambdaHarness({
        'svc-salute': { sayHello: handler },
      });

      const mockSdkLambda = { send: mockSend } as unknown as LambdaClient;

      when('[t0] getOneLambdaContract is called', () => {
        // note: useThen stores a shallow copy of its result (enumerable own props
        //       only), so capture a plain summary instead of the Error instance —
        //       otherwise instanceof and .message are lost across then blocks
        const caught = useThen(
          'throws LambdaIntrospectionBlockedError',
          async () => {
            const error = await getError(
              getOneLambdaContract(
                { which: { service: 'svc-salute', function: 'sayHello' } },
                {
                  log,
                  env: { access: 'prod' },
                  aws: { lambda: { sdk: mockSdkLambda } },
                },
              ),
            );
            return {
              isExpectedType: error instanceof LambdaIntrospectionBlockedError,
              message: error instanceof Error ? error.message : String(error),
            };
          },
        );

        then('error is LambdaIntrospectionBlockedError', () => {
          expect(caught.isExpectedType).toBe(true);
        });

        then('error message indicates prod access', () => {
          expect(caught.message).toContain('prod');
        });
      });
    },
  );

  given('[case10] getOneLambdaContract when function not found', () => {
    // note: harness parses function name as {service}-{access}-{function}
    //       service follows svc-$noun pattern
    const { mockSend } = createInProcessLambdaHarness({});

    const mockSdkLambda = { send: mockSend } as unknown as LambdaClient;

    when('[t0] getOneLambdaContract is called for absent function', () => {
      // note: capture a plain summary (see case9 note on useThen shallow copy)
      const caught = useThen('throws LambdaFunctionNotFoundError', async () => {
        const error = await getError(
          getOneLambdaContract(
            { which: { service: 'svc-missed', function: 'noSuchFunction' } },
            {
              log,
              env: { access: 'prep' },
              aws: { lambda: { sdk: mockSdkLambda } },
            },
          ),
        );
        return {
          isExpectedType: error instanceof LambdaFunctionNotFoundError,
          message: error instanceof Error ? error.message : String(error),
        };
      });

      then('error is LambdaFunctionNotFoundError', () => {
        expect(caught.isExpectedType).toBe(true);
      });

      then('error message names the function', () => {
        expect(caught.message).toContain('svc-missed-prep-noSuchFunction');
      });
    });
  });

  given('[case11] getAllLambdaContracts via in-process harness', () => {
    const userSchema = {
      input: z.object({ userId: z.string() }),
      output: z.object({ name: z.string(), email: z.string() }),
    };

    const settingsSchema = {
      input: z.object({ userId: z.string() }),
      output: z.object({
        theme: z.enum(['light', 'dark']),
        language: z.string(),
      }),
    };

    const getUserHandler = genLambdaEndpoint.forAsk(
      {
        schema: userSchema,
        invoke: async () => ({ name: 'Test', email: 'test@example.com' }),
      },
      { env: { access: 'prep' } },
    );

    const getSettingsHandler = genLambdaEndpoint.forAsk(
      {
        schema: settingsSchema,
        invoke: async () => ({ theme: 'dark' as const, language: 'en' }),
      },
      { env: { access: 'prep' } },
    );

    // note: harness parses function name as {service}-{access}-{function}
    //       service follows svc-$noun pattern: svc-user-prep-getUser
    const { mockSend } = createInProcessLambdaHarness({
      'svc-user': {
        getUser: getUserHandler,
        getSettings: getSettingsHandler,
      },
    });

    /**
     * .mock = ListFunctionsCommand response
     *   .rule = rule.forbid.acceptance.mocks
     * .why = getAllLambdaContracts calls ListFunctions to discover lambdas;
     *        real AWS would return these function names; the fake returns a fixed
     *        set so the bare-name keying can be verified deterministically in-process
     * .real = verified against real deployed lambdas in
     *        blackbox/deployed.introspection.acceptance.test.ts
     */
    const mockSdkLambda = {
      send: jest.fn().mockImplementation(async (command) => {
        // handle ListFunctionsCommand
        if (command.constructor.name === 'ListFunctionsCommand') {
          return {
            Functions: [
              { FunctionName: 'svc-user-prep-getUser' },
              { FunctionName: 'svc-user-prep-getSettings' },
            ],
            NextMarker: undefined,
          };
        }
        // delegate invoke to harness
        return mockSend(command);
      }),
    } as unknown as LambdaClient;

    when('[t0] getAllLambdaContracts is called', () => {
      const result = useThen('returns contracts', async () =>
        getAllLambdaContracts(
          { which: { service: 'svc-user' } },
          {
            log,
            env: { access: 'prep' },
            aws: { lambda: { sdk: mockSdkLambda } },
          },
        ),
      );

      then('result is a record', () => {
        expect(typeof result).toBe('object');
        expect(result).not.toBeNull();
      });

      then('keys are bare function names (not full names)', () => {
        const keys = Object.keys(result);
        // vision: keys should be 'getUser', 'getSettings' not 'svc-user-prep-getUser'
        expect(keys).toContain('getUser');
        expect(keys).toContain('getSettings');
        // full names should not appear
        expect(keys).not.toContain('svc-user-prep-getUser');
      });

      then('contracts have expected schema structure', () => {
        const getUserContract = result['getUser'];
        expect(getUserContract).toBeDefined();
        expect(getUserContract?.input).toBeDefined();
        expect(getUserContract?.output).toBeDefined();
        expect((getUserContract?.input as any).properties).toHaveProperty(
          'userId',
        );
      });

      then('result matches snapshot', () => {
        // explicit assertions before snapshot
        expect(Object.keys(result).length).toBe(2);
        expect(result['getUser']).toBeDefined();
        expect(result['getSettings']).toBeDefined();
        expect(result).toMatchSnapshot();
      });
    });
  });

  given('[case12] getAllLambdaContracts is all-or-none', () => {
    // a service where one function does not support introspection: the whole
    // batch must fail loud rather than return a partial contract set
    const getUserHandler = genLambdaEndpoint.forAsk(
      {
        schema: {
          input: z.object({ userId: z.string() }),
          output: z.object({ name: z.string() }),
        },
        invoke: async () => ({ name: 'Test' }),
      },
      { env: { access: 'prep' } },
    );

    // handler gated to prod: not introspectable when queried in prep
    const prodOnlyHandler = genLambdaEndpoint.forAsk(
      {
        schema: {
          input: z.object({ x: z.number() }),
          output: z.object({ y: z.number() }),
        },
        invoke: async () => ({ y: 42 }),
      },
      { env: { access: 'prod' } },
    );

    const { mockSend } = createInProcessLambdaHarness({
      'svc-user': {
        getUser: getUserHandler,
        prodOnly: prodOnlyHandler,
      },
    });

    /**
     * .mock = ListFunctionsCommand response
     *   .rule = rule.forbid.acceptance.mocks
     * .why = discovery of the service's functions; the fake lists both so the
     *        all-or-none failure can be verified deterministically in-process
     * .real = verified against real deployed lambdas in
     *        blackbox/deployed.introspection.acceptance.test.ts
     */
    const mockSdkLambda = {
      send: jest.fn().mockImplementation(async (command) => {
        if (command.constructor.name === 'ListFunctionsCommand') {
          return {
            Functions: [
              { FunctionName: 'svc-user-prep-getUser' },
              { FunctionName: 'svc-user-prep-prodOnly' },
            ],
            NextMarker: undefined,
          };
        }
        return mockSend(command);
      }),
    } as unknown as LambdaClient;

    when('[t0] one function does not support introspection', () => {
      // capture a plain summary (useThen stores enumerable own props only)
      const caught = useThen(
        'throws LambdaIntrospectionNotSupportedError',
        async () => {
          const error = await getError(
            getAllLambdaContracts(
              { which: { service: 'svc-user' } },
              {
                log,
                env: { access: 'prep' },
                aws: { lambda: { sdk: mockSdkLambda } },
              },
            ),
          );
          return {
            isExpectedType:
              error instanceof LambdaIntrospectionNotSupportedError,
            message: error instanceof Error ? error.message : String(error),
          };
        },
      );

      then('error is LambdaIntrospectionNotSupportedError', () => {
        expect(caught.isExpectedType).toBe(true);
      });

      then('error names the offending function', () => {
        expect(caught.message).toContain('svc-user-prep-prodOnly');
      });
    });
  });

  /**
   * .what = the CROSSED clamp: a schema that carries BOTH a domain-object position and a
   *         `.default()` field, introspected end-to-end
   * .why = each half shipped and was tested alone, so the pair never crossed and the defect
   *        was invisible. `X.contract()` coerces, a coerce IS a `.transform()`, and zod's
   *        default `io: 'output'` throws `Transforms cannot be represented in JSON Schema` —
   *        which takes down `getAllLambdaContracts` for the WHOLE service, not one handler
   *
   * .clamp = goes RED under a bare `z.toJSONSchema(schema)` (the pre-repair renderer) and
   *          GREEN under `{ io: 'input' }`. verified by revert, not by inspection
   */
  given(
    '[case13] introspection of a domain-object schema with a defaulted field',
    () => {
      class Surfer extends DomainEntity<Surfer> implements Surfer {
        public static primary = ['uuid'] as const;
        public static schema = z.object({
          uuid: z.string(),
          name: z.string(),
        });
      }

      const handler = genLambdaEndpoint.forAsk(
        {
          schema: {
            input: z.object({
              surfer: Surfer.contract(), // <-- coerces, so it renders as a transform
              board: z.string().default('foamboard'), // <-- differs across the two io faces
            }),
            /**
             * .note = ⚠️ `z.void()` sat here and it CRASHED this case — zod refuses it at BOTH
             *         io faces (`Void cannot be represented in JSON Schema`), so any endpoint
             *         that introspects cannot declare one. measured across void/undefined/
             *         unknown/never/null/any, and the throw is io-INDEPENDENT, so it predates
             *         the `{ io: 'input' }` repair rather than follows from it.
             *         zod clamps this in its OWN suite, so it is a stated contract rather
             *         than an accident of a version:
             *         `zod/src/v4/classic/tests/to-json-schema.test.ts:304` reads
             *         `expect(() => z.toJSONSchema(z.void())).toThrow(...)`
             * .note = `z.null()` is the input-only idiom that PUBLISHES — it renders
             *         `{"type":"null"}`, an honest claim a cross-service caller can read.
             *         `z.unknown()` renders `{}`, which is byte-identical to `z.any()`, so it
             *         states no more than the rubber-stamp the wish complained of
             */
            output: z.null(),
          },
          invoke: async () => null,
        },
        { env: { access: 'prep' } },
      );

      when('[t0] invoked with introspect payload', () => {
        const result = useThen(
          'handler returns schema rather than throws',
          async () =>
            runLambdaEndpoint.onReferenced({
              handler,
              event: { introspect: 'schema' } as any,
            }),
        ) as unknown as LambdaEndpointSchema;

        then('the dobj position publishes its WIRE shape', () => {
          const surfer = (result.input as any).properties.surfer;
          expect(surfer.properties.uuid).toBeDefined();
          expect(surfer.properties.name).toBeDefined();
        });

        then(
          'the x-domain-object pragma survives, so codegen can find it',
          () => {
            const surfer = (result.input as any).properties.surfer;
            expect(surfer['x-domain-object']).toEqual({
              name: 'Surfer',
              kind: 'entity',
              primary: ['uuid'],
            });
          },
        );

        then('a defaulted field publishes as OPTIONAL, never required', () => {
          // the wire face is what a caller SENDS, and a caller need not send a defaulted field.
          // the instance face would list it required — a lie to every cross-service caller
          expect((result.input as any).required).toEqual(['surfer']);
          expect((result.input as any).properties.board).toBeDefined();
        });

        then('result matches snapshot', () => {
          expect(result.input).toBeDefined();
          expect(result).toMatchSnapshot();
        });
      });
    },
  );

  /**
   * .what = ONE endpoint that carries an `X.contract()` position on BOTH borders — a plain
   *         dobj on the input, a dobj with a `.ref()` field on the output — introspected
   *         end-to-end
   * .why = the vision's acceptance names "a two-border endpoint with real `X.contract()` /
   *        `.ref()` positions emits on both borders, pragma intact". before this case that
   *        bound was proven by the UNION of two endpoints — `[case13]` clamps the input
   *        border while its output is `z.null()`, and the codegen-refs suites clamp the
   *        output border while their inputs are plain. a union of two halves is not the
   *        claim: the claim is that ONE renderer call reaches both slots of one schema
   *
   * .clamp = PROVEN TO BITE — revert `getJsonSchemaFromZod` to a bare `z.toJSONSchema(schema)`
   *          and all 5 rows of this case go RED; restore and all 5 go green. so the face is
   *          load-bearing at both slots of one schema, measured rather than argued
   *
   * .bound = the face is folded INTO `getJsonSchemaFromZod`, so "the face reached one border
   *          and not the other" is not a state this repo can enter. what this case adds over
   *          `[case13]` is that one schema's BOTH slots carry a coerce and both survive it —
   *          and the output-side `.ref()` pragma, which no other introspection case reads
   */
  given(
    '[case14] introspection of an endpoint with a dobj on BOTH borders',
    () => {
      class Seaturtle extends DomainEntity<Seaturtle> implements Seaturtle {
        public static primary = ['uuid'] as const;
        public static schema = z.object({ uuid: z.string(), name: z.string() });
      }
      class SurfTrophy extends DomainEntity<SurfTrophy> implements SurfTrophy {
        public static primary = ['uuid'] as const;
        public static schema = z.object({
          uuid: z.string(),
          rider: Seaturtle.contract().ref('primary'), // <-- a REF position, output side
        });
      }

      const handler = genLambdaEndpoint.forAsk(
        {
          schema: {
            input: z.object({ rider: Seaturtle.contract() }), // <-- coerces, input border
            output: z.object({ trophy: SurfTrophy.contract() }), // <-- coerces, output border
          },
          invoke: async () => ({
            trophy: new SurfTrophy({ uuid: 't1', rider: { uuid: 's1' } }),
          }),
        },
        { env: { access: 'prep' } },
      );

      when('[t0] invoked with introspect payload', () => {
        const result = useThen(
          'handler returns schema rather than throws',
          async () =>
            runLambdaEndpoint.onReferenced({
              handler,
              event: { introspect: 'schema' } as any,
            }),
        ) as unknown as LambdaEndpointSchema;

        then('the INPUT border publishes its wire shape, pragma intact', () => {
          const rider = (result.input as any).properties.rider;
          expect(rider.properties.uuid).toBeDefined();
          expect(rider.properties.name).toBeDefined();
          expect(rider['x-domain-object']).toEqual({
            name: 'Seaturtle',
            kind: 'entity',
            primary: ['uuid'],
          });
        });

        then(
          'the OUTPUT border publishes its wire shape, pragma intact',
          () => {
            const trophy = (result.output as any).properties.trophy;
            expect(trophy.properties.uuid).toBeDefined();
            expect(trophy['x-domain-object']).toEqual({
              name: 'SurfTrophy',
              kind: 'entity',
              primary: ['uuid'],
            });
          },
        );

        then('the output-side REF position keeps its own ref pragma', () => {
          // .why = a ref renders as the referenced dobj's KEY rather than its whole shape,
          //        and `assertAllDomainObjectRefsBind` binds it by this pragma. so a face
          //        that flattened the ref would destroy the bind with no crash and no tell
          // .note = the ref pragma is `{ of, by }`, NOT `{ name }` like `x-domain-object`.
          //         I asserted `.name` here and it measured `undefined` — the two pragmas
          //         are different shapes, and the first draft of this case assumed one
          const rider = (result.output as any).properties.trophy.properties
            .rider;
          expect(rider['x-domain-object-ref']).toEqual({
            of: 'Seaturtle',
            by: 'primary',
          });
          expect(rider.properties.uuid).toBeDefined(); // the KEY, not the whole shape
        });

        then('result matches snapshot', () => {
          expect(result.input).toBeDefined();
          expect(result.output).toBeDefined();
          expect(result).toMatchSnapshot();
        });
      });
    },
  );

  /**
   * .what = the three input-only output declarations, rendered SIDE BY SIDE
   * .why = the wish's headline acceptance asks that input-only validation be declarable
   *        "explicitly and greppably — a reviewer can tell 'the author chose not to validate
   *        output' apart from 'the author forgot', from the declaration alone". this PR
   *        answers it with `z.null()`, and until this case that answer lived only in prose:
   *        `[case13]` pins that `z.null()` renders, and pins not one word about whether it
   *        is DISTINGUISHABLE from the rubber-stamp it replaces
   *
   * ⚠️ .what it clamps = the DIFFERENCE, never one rendering. `z.any()` and `z.unknown()`
   *        publish a document whose ONLY key is the `$schema` boilerplate — a claim about
   *        no value at all — while `z.null()` adds `type: 'null'`. so the greppability the
   *        wish asks for is a property of the published bytes, and this is where it is
   *        measured (rule.require.measure-the-value-you-emit)
   *
   * ⚠️ .note = these expectations are MEASURED, and my first draft of them was wrong. the
   *         vision says `z.any()` renders `{}`, which is true of a bare `z.toJSONSchema`
   *         call and false at THIS surface: introspection publishes a whole json-schema
   *         document, so `$schema` rides along. the claim survives the correction and the
   *         assertion I wrote from the prose did not — a run at the surface a caller meets
   *         is the only thing that settles the surface a caller meets
   */
  given(
    '[case15] the published face of each input-only output declaration',
    () => {
      const asPublishedOutput = async (output: z.ZodType): Promise<unknown> => {
        const handler = genLambdaEndpoint.forAsk(
          {
            schema: { input: z.object({ uuid: z.string() }), output },
            invoke: async () => null as never,
          },
          { env: { access: 'prep' } },
        );
        const result = (await runLambdaEndpoint.onReferenced({
          handler,
          event: { introspect: 'schema' } as any,
        })) as unknown as LambdaEndpointSchema;
        return result.output;
      };

      when('[t0] each declaration is introspected', () => {
        then(
          'z.null() publishes an HONEST claim a caller can read',
          async () => {
            expect(await asPublishedOutput(z.null())).toEqual({
              $schema: 'https://json-schema.org/draft/2020-12/schema',
              type: 'null',
            });
          },
        );

        then(
          'z.any() publishes the BOILERPLATE alone — the rubber-stamp',
          async () => {
            // the document carries `$schema` and not one key that describes a value
            expect(await asPublishedOutput(z.any())).toEqual({
              $schema: 'https://json-schema.org/draft/2020-12/schema',
            });
          },
        );

        then(
          'z.unknown() publishes the SAME empty claim as z.any()',
          async () => {
            // .why = this is why `z.unknown()` is not the idiom. it reads as a deliberate choice
            //        in source and publishes byte-identical to the stamp the wish complained of
            expect(await asPublishedOutput(z.unknown())).toEqual(
              await asPublishedOutput(z.any()),
            );
          },
        );

        then(
          'so the honest idiom is DISTINGUISHABLE from the rubber-stamp',
          async () => {
            expect(await asPublishedOutput(z.null())).not.toEqual(
              await asPublishedOutput(z.any()),
            );
          },
        );
      });
    },
  );
});
