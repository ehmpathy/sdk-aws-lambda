import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import type { execFileSync } from 'node:child_process';
import { exportAwsCredentialsFromSsoProfile, useKeyrack } from './useKeyrack';

describe('exportAwsCredentialsFromSsoProfile', () => {
  given('[case1] an sso session the aws cli refuses (a non-zero exit)', () => {
    // a fake injected via context: the shape node's execFileSync throws on a non-zero exit
    const execRefused = (() => {
      throw Object.assign(new Error('the sso token for this profile has expired'), {
        status: 255,
        signal: null,
      });
    }) as unknown as typeof execFileSync;

    when('[t0] the export is attempted', () => {
      then('it throws a ConstraintError that names the fix', async () => {
        const error = await getError(async () =>
          exportAwsCredentialsFromSsoProfile(
            { profile: 'ehmpathy.demo.ehmpath' },
            { exec: execRefused },
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'run: aws sso login --profile ehmpathy.demo.ehmpath',
        );
      });

      then('the cli refusal stays on the cause chain', async () => {
        const error = await getError(async () =>
          exportAwsCredentialsFromSsoProfile(
            { profile: 'ehmpathy.demo.ehmpath' },
            { exec: execRefused },
          ),
        );
        expect((error.cause as Error).message).toContain('has expired');
      });
    });
  });

  given('[case2] an export the 30s bound kills (a stall)', () => {
    // a fake injected via context: the shape node's execFileSync throws on a timeout
    const execTimedOut = (() => {
      throw Object.assign(new Error('spawnSync aws ETIMEDOUT'), {
        code: 'ETIMEDOUT',
        signal: 'SIGTERM',
        status: null,
      });
    }) as unknown as typeof execFileSync;

    when('[t0] the export is attempted', () => {
      then(
        'it throws a MalfunctionError, since a stall is a slow host, never a dead login',
        async () => {
          const error = await getError(async () =>
            exportAwsCredentialsFromSsoProfile(
              { profile: 'ehmpathy.demo.ehmpath' },
              { exec: execTimedOut },
            ),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain('stalled past 30s');
          expect(error.message).not.toContain('aws sso login');
        },
      );
    });
  });

  given('[case3] an export the cli answers', () => {
    const execAnswered = (() =>
      [
        'export AWS_ACCESS_KEY_ID=fake-access-key-id-only',
        'export AWS_SECRET_ACCESS_KEY=fake-secret',
        'a banner line the parse skips',
      ].join('\n')) as unknown as typeof execFileSync;

    when('[t0] the export runs', () => {
      then('it returns each `export KEY=VALUE` line as a record', () => {
        expect(
          exportAwsCredentialsFromSsoProfile(
            { profile: 'ehmpathy.demo.ehmpath' },
            { exec: execAnswered },
          ),
        ).toEqual({
          AWS_ACCESS_KEY_ID: 'fake-access-key-id-only',
          AWS_SECRET_ACCESS_KEY: 'fake-secret',
        });
      });
    });
  });
});

/**
 * .what = clamp the ci branch of useKeyrack: the ec2 metadata bar lands, and keyrack is skipped
 * .why  = in ci, useKeyrack returns before its keyrack path; the bar must still land there, as
 *         main's env setup did, so an instance role can never stand in for the oidc creds
 *         (fulcrum F9). the template omits the bar on this path, so a template revert reddens this
 */
describe('useKeyrack', () => {
  given('[case1] an unattended ci runner', () => {
    when('[t0] useKeyrack runs', () => {
      then('the metadata bar lands and keyrack is never sourced', () => {
        const env: NodeJS.ProcessEnv = { CI: 'true' };
        const calls: unknown[] = [];
        useKeyrack(
          { env: 'test' },
          {
            env,
            cwd: '/repo',
            keyrack: { source: (input) => calls.push(input) },
            readText: () => 'awsAccountId: 123',
          },
        );
        expect(env.AWS_EC2_METADATA_DISABLED).toEqual('true');
        expect(calls).toEqual([]);
      });
    });
  });

  given('[case2] a repo with no keyrack manifest', () => {
    when('[t0] useKeyrack runs', () => {
      then('the metadata bar lands and keyrack is never sourced', () => {
        const env: NodeJS.ProcessEnv = {};
        const calls: unknown[] = [];
        useKeyrack(
          { env: 'test' },
          {
            env,
            cwd: '/repo',
            keyrack: { source: (input) => calls.push(input) },
            readText: () => null,
          },
        );
        expect(env.AWS_EC2_METADATA_DISABLED).toEqual('true');
        expect(calls).toEqual([]);
      });
    });
  });
});
