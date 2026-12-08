import { ConstraintError } from 'helpful-errors';
import { genContextLogTrail } from 'sdk-logs';
import { genTempDir, getError, given, then, useThen, when } from 'test-fns';

import { asLambdaEvent } from '@/src/domain.operations/asLambdaEvent/asLambdaEvent';
import { genLambdaAuthKeyPairForTest } from '@/src/domain.operations/lambdaAuth/genLambdaAuthKeyPairForTest';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { onSerialized } from './runLambdaEndpoint.onSerialized';

const CONTEXT = {
  ...genContextLogTrail({ trail: null, env: null }),
  env: { access: 'test' as const },
};

/**
 * .what = a temp repo whose one handler echoes the frame it received, and the function name aws
 *         would report
 * .why = the local locus reads a serverless.yml off disk, so a hermetic test supplies one. a plain
 *        js handler makes the bytes of the frame the subject of the test, with no endpoint to
 *        verify them (rule.require.hermetic-tests)
 */
const genLocalRepoOfEcho = (): string => {
  const dir = genTempDir({ slug: 'run-lambda-endpoint-auth-local' });
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'temp' }));
  writeFileSync(
    join(dir, 'serverless.yml'),
    [
      'service: svc-example',
      'functions:',
      '  getJob:',
      '    handler: handler.getJob',
    ].join('\n'),
  );
  writeFileSync(
    join(dir, 'handler.js'),
    `exports.getJob = async (frame, context) => ({ frame, functionName: context.functionName });`,
  );
  return dir;
};

/**
 * .what = the registered claims and header of a jwt, read without trust
 * .why = the test asserts what the sdk minted; no verify is under test here
 */
const asDecodedToken = (input: {
  token: string;
}): { header: Record<string, unknown>; body: Record<string, unknown> } => {
  const [header, body] = input.token.split('.');
  const decode = (part: string | undefined): Record<string, unknown> =>
    JSON.parse(Buffer.from(part ?? '', 'base64url').toString());
  return { header: decode(header), body: decode(body) };
};

describe('runLambdaEndpoint.onSerialized with an auth context', () => {
  given('[case1] a local endpoint that echoes the frame it receives', () => {
    const dir = genLocalRepoOfEcho();

    when('[t0] the run carries claims and a signer', () => {
      const output = useThen('the run answers', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-suite',
          kid: 'svc-suite.test',
        });
        const result = await onSerialized<
          unknown,
          {
            frame: { event: unknown; trail: unknown; auth?: { token: string } };
            functionName: string;
          }
        >(
          {
            which: { service: 'svc-example', function: 'getJob' },
            event: { which: { job: { uuid: 'job-1' } } },
            at: 'local',
            from: dir,
          },
          {
            ...CONTEXT,
            auth: {
              claims: { as: 'customer', customerUuid: 'c1' },
              signer: pair.signer,
            },
          },
        );
        return { result, pair };
      });

      then('the frame carries a token beside the trail', () => {
        expect(Object.keys(output.result.frame).sort()).toEqual([
          'auth',
          'event',
          'trail',
        ]);
        expect(typeof output.result.frame.auth?.token).toEqual('string');
      });

      then('the token is bound to the function the endpoint reports', () => {
        const { body } = asDecodedToken({
          token: output.result.frame.auth!.token,
        });
        expect(body.aud).toEqual(output.result.functionName);
        expect(body.iss).toEqual('svc-suite');
        expect(body.caller).toEqual({ as: 'customer', customerUuid: 'c1' });
      });

      then('the token names the key that signed it', () => {
        const { header } = asDecodedToken({
          token: output.result.frame.auth!.token,
        });
        expect(header).toMatchObject({ alg: 'ES256', kid: 'svc-suite.test' });
      });

      then('the frame as emitted, with the moments masked', () => {
        const { header, body } = asDecodedToken({
          token: output.result.frame.auth!.token,
        });
        expect({
          keys: Object.keys(output.result.frame).sort(),
          trail: { exid: '<masked>' },
          token: {
            header,
            body: {
              ...body,
              iat: '<masked>',
              exp: '<masked>',
              nbf: '<masked>',
            },
          },
        }).toMatchSnapshot();
      });
    });

    when('[t1] the run carries no signer', () => {
      const output = useThen('the run answers', async () =>
        onSerialized<unknown, { frame: Record<string, unknown> }>(
          {
            which: { service: 'svc-example', function: 'getJob' },
            event: { which: { job: { uuid: 'job-1' } } },
            at: 'local',
            from: dir,
          },
          CONTEXT,
        ),
      );

      then('the frame is the two-key frame, as before auth existed', () => {
        expect(Object.keys(output.frame).sort()).toEqual(['event', 'trail']);
      });
    });
  });

  given('[case2] a cloud run of an event declared as api gateway', () => {
    when('[t0] the run carries claims and a signer', () => {
      const outcome = useThen('the run is refused', async () => {
        const pair = await genLambdaAuthKeyPairForTest({
          issuer: 'svc-suite',
          kid: 'svc-suite.test',
        });
        // the refusal lands before any call to aws, so no credentials are needed
        const error = await getError(
          onSerialized(
            {
              which: { service: 'svc-example', function: 'getJob' },
              event: asLambdaEvent.fromApiGateway({ httpMethod: 'POST' }),
              at: 'cloud',
            },
            {
              ...CONTEXT,
              auth: {
                claims: { as: 'customer', customerUuid: 'c1' },
                signer: pair.signer,
              },
            },
          ),
        );
        return { error };
      });

      then('the refusal names the envelope that cannot carry a token', () => {
        expect(outcome.error).toBeInstanceOf(ConstraintError);
        expect(outcome.error.message).toContain(
          'an api gateway event cannot carry an auth token',
        );
      });
    });
  });
});
