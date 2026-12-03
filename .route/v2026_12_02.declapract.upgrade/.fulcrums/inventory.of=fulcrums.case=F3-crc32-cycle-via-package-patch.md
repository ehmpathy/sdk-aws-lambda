# F3 — a prod-dep cycle in `@aws-crypto/crc32`, cleared by upgrades, not a patch

## .the fork

the new `test:lint:cycles` (dpdm) scans `node_modules` on purpose (`.dpdmrc.yaml`, `rule.forbid.dpdm-exclude-change`). it reported `@aws-crypto/crc32@5.2.0`: `index.js` ⇄ `aws_crc32.js`, at prod scope via `@smithy/core@3.25.1`.

| option | verdict |
|---|---|
| A. upgrade the direct deps until no prod path reaches `@aws-crypto/crc32` | **taken** |
| B. a package patch that breaks the cycle inside crc32 | refused: first taken, then reworked. the premise "no upgrade fixes it" was measured on crc32 alone, never on what pulls it in |
| C. an `exclude` entry for `@aws-crypto/crc32` | refused: the policy forbids an exclude for a prod-dep cycle |
| D. replace the dependency | refused: it is the aws sdk itself |

## .why A

`@smithy/core@3.41.1` dropped `@aws-crypto/crc32` from its deps (`npm view @smithy/core@3.41.1 dependencies` → `tslib`, `@smithy/types`). two prod paths still reached the old core:

- `@aws-sdk/client-lambda@3.1045.0`, a direct dep → `rhx set.package.upgrade` to `3.1183.0`
- `@aws-sdk/client-account` and `client-iam@3.1042.0`, auto-installed peers (`>=3`) of `sdk-environment@0.1.5`, frozen at a stale lockfile resolution → `pnpm update --depth Infinity` on the two, approved once by the human (no paved lever re-resolves an indirect dep)

after: `pnpm why @aws-crypto/crc32 --prod` → empty. the patch and its note are removed, and `pnpm.patchedDependencies` no longer names crc32.

the consumer half is now true as well: a consumer resolves the same `>=3` peers to a fresh release, which carries no crc32.

## .rework — clean

restore the patch from rmsafe trash and its `patchedDependencies` line, if a downgrade is ever forced.

## .confidence — 90%

- the residue: crc32 is still in the DEV tree (via `declastruct-aws`, `rhachet`). dpdm's glob `src/**/!(*.test).ts` does reach a dev package: `src/.test/useKeyrack.ts` and `src/.test.assets/useKeyrack.ts` import `rhachet/keyrack`. lint still passes with no patch, so that path reaches no cycle today. a future `rhachet` that pulls crc32 into `keyrack` would turn lint red on a dev dep, where a devDep exclude entry is the sanctioned answer
- the aws sdk bump (3.1045 → 3.1183) is a minor jump in one family; types, lint, unit 1919/1919, integration 184/184, acceptance 513/513 all pass after it

## .where

- `package.json`: `@aws-sdk/client-lambda` 3.1183.0; crc32 line gone from `pnpm.patchedDependencies`
- `pnpm-lock.yaml`: re-resolved peers

## .verdict

awaits the human's review.
