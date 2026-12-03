# F6 — the ec2 metadata bar lands after the sso cred export

## .the fork

once F5 let integration past keyrack, its globalSetup failed: `aws configure export-credentials --profile ehmpathy.test.ehmpath` → `No credentials found in credential_source referenced in profile`. that profile reads its source creds via `credential_source = Ec2InstanceMetadata`. the template set `AWS_EC2_METADATA_DISABLED=true` BEFORE the export, and `execFileSync` passes no `env`, so the cli child inherited the bar and could not read its own source.

| option | verdict |
|---|---|
| A. export first, then clear the profile keys, then set the bar | **taken** |
| B. pass an `env` to the cli with the bar removed | refused: same result with more surface; the bar would still precede the export in the reader's eye |

## .why A

main's global setup did exactly this, on purpose (its note: the cli export must stay free to read the profile's own credential source). no aws client is built between the export and the bar, so every test still runs barred; the env clamps (`jest.integration.env.integration.test.ts` case1) prove it, 184/184.

## .rework — clean

reorder of the tail of `useKeyrack`, in one template-owned file. upstream: same dream as F5.

## .confidence — 90%

the reorder also merges the static-creds early return into one path (profile keys cleared in both cases), which is behavior-equal: the splice already cleared them.

## .verdict

awaits the human's review.
