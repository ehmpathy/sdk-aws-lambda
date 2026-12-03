# F2 — aws auth in test setup, restored by a declared `awsAccountId`

## .the fork

main's test setup barred the ec2 metadata service (`AWS_EC2_METADATA_DISABLED=true`) in both jest env files, and spliced the sso profile's static creds into the env, so a test could never fall through to this box's instance role (another account). the template's `src/.test/useKeyrack.ts` does both, plus strict keyrack mode, but only when `isAwsAuthDeclared` finds an `awsAccountId:` key in `declapract.use.yml`. this repo declared none, so after the upgrade neither guard ran (H2, H5).

| option | verdict |
|---|---|
| A. declare `awsAccountId: '805192865516'` (the demo account the suites invoke; the same account HEAD's ci role names) | **taken** |
| B. re-add the IMDS line to the jest env files | refused: they are template-owned, so the next upgrade erases it again, which is exactly how H2 happened |
| C. edit the template's `useKeyrack.ts` gate | refused: same reason, and the fix belongs upstream if anywhere |

## .why A

- it is the template's own declared switch for this behavior, so it survives every later upgrade
- every npm-package practice in this search that names `awsAccountId` is a test fixture; the `config` practice that reads it is lambda-service only. so the key adds no files here

## .rework — clean

delete one line in `declapract.use.yml`.

## .confidence — 80%, and why not higher

- strict mode now covers every `env.test` key in the extended role racks, which includes `OPENROUTER_API_KEY` from the mechanic rack. no test reads it, but strict refuses the suite while it is absent (D4). that is a human fill, and a template/rack seam worth an upstream look (caught dream)

## .where

- `declapract.use.yml`

## .verdict

awaits the human's review.
