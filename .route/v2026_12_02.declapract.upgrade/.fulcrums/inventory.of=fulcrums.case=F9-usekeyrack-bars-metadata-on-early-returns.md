# F9 — `useKeyrack` sets the ec2 metadata bar on its early returns

## .the fork

main's `jest.acceptance.env.ts:49` and `jest.integration.env.ts:47` set `AWS_EC2_METADATA_DISABLED = 'true'` unconditionally, documented as the backstop for the paths where `useKeyrack` returns early: `process.env.CI`, and a repo with no `.agent/keyrack.yml`. the template moved the bar into `useKeyrack`, after both returns, so in ci the bar never lands. this repo's own clamps (`jest.integration.env.integration.test.ts:83`, `jest.acceptance.env.acceptance.test.ts:27`) went red in ci only.

| option | verdict |
|---|---|
| A. `useKeyrack` sets the bar on both early returns | **taken** |
| B. restore the bar as a line in each jest env setup file | refused: two copies of one concern, beside the template's single home |
| C. relax the clamps to skip in ci | refused: it deletes the guard that caught the regression |

## .why A

one home for the bar, the one the template already chose; it restores main's guarantee on every path. in ci no cli export runs, so F6's order does not apply.

## .rework — clean

move two lines to the env setup files, or drop them once the practice ships the same fix.

## .confidence — 85%

the practice may judge the bar unneeded in ci (oidc creds are static env vars, read before imds). this repo's clamps say otherwise, and main agreed.

## .verdict

awaits the human's review.
