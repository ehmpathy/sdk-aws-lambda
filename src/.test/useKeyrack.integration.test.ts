import { given, then, when } from 'test-fns';

import { useKeyrack } from './useKeyrack';

/**
 * .what = clamp the skip that lets the globalSetup export the sso creds once per run
 * .why  = each test file once exported the sso creds itself, 22 concurrent cli calls on a
 *         thorough run, and the slow ones hit the 30s kill. the cure exports once in the parent;
 *         it works only while a call with static creds present makes zero exports. a revert of
 *         that skip brings the race back silently
 * .note = integration, not unit: `useKeyrack` reads this repo's real `.agent/keyrack.yml` and
 *         `declapract.use.yml` (which declares an aws account). the keyrack source and the export
 *         are fakes via context, so no aws call is made
 */
describe('useKeyrack', () => {
  const genFakes = () => {
    const calls = { source: 0, exportCreds: 0 };
    const keyrack = {
      source: () => {
        calls.source += 1;
      },
    };
    const exportCreds = () => {
      calls.exportCreds += 1;
      return {
        AWS_ACCESS_KEY_ID: 'fake-access-key-id-only',
        AWS_SECRET_ACCESS_KEY: 'fake-secret',
        AWS_SESSION_TOKEN: 'fake-token',
      };
    };
    return { calls, keyrack, exportCreds };
  };

  given(
    '[case1] the global setup already spliced static creds into the env',
    () => {
      when('[t0] each of 22 test files runs its own useKeyrack', () => {
        then('not one of them calls the cli export', () => {
          const fakes = genFakes();
          const env: NodeJS.ProcessEnv = {
            AWS_ACCESS_KEY_ID: 'fake-access-key-id-only',
            AWS_PROFILE: 'ehmpathy.demo.ehmpath',
          };
          Array.from({ length: 22 }).forEach(() =>
            useKeyrack(
              { env: 'test' },
              { env, keyrack: fakes.keyrack, exportCreds: fakes.exportCreds },
            ),
          );
          expect(fakes.calls.exportCreds).toEqual(0);
          expect(env.AWS_PROFILE).toBeUndefined();
        });
      });
    },
  );

  given('[case2] a fresh env, as the global setup meets it', () => {
    when('[t0] useKeyrack runs once', () => {
      then('it exports once, splices the static creds, and bars the metadata service', () => {
        const fakes = genFakes();
        const env: NodeJS.ProcessEnv = { AWS_PROFILE: 'ehmpathy.demo.ehmpath' };
        useKeyrack(
          { env: 'test' },
          { env, keyrack: fakes.keyrack, exportCreds: fakes.exportCreds },
        );
        expect(fakes.calls.exportCreds).toEqual(1);
        expect(env.AWS_ACCESS_KEY_ID).toEqual('fake-access-key-id-only');
        expect(env.AWS_PROFILE).toBeUndefined();
        expect(env.AWS_EC2_METADATA_DISABLED).toEqual('true');
      });
    });
  });
});
