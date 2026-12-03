# F1 · middy's CJS types are repaired by a package patch, not a tsconfig switch or per-line suppression

## .the fork

under typescript 7 + `module: node16` (owned by the declapract `typescript-node` best-practice, via a CONTAINS check that overwrites any other value), every `@middy/*` import fails tsc: TS1479 on value imports, TS1541 on type imports. 21 sites.

root cause: `@middy/*@4.7.0` ships `"type": "module"`, and its `exports.require.types` points at `index.d.ts`. in a module package a `.d.ts` is read as ESM, so tsc believes the CJS entry is ESM. the runtime is correct: `require` gets `index.cjs`, which sets `__esModule` + `exports.default`, and the unit suites pass.

options:
- **A. a package patch** per `@middy/*` package (via `rhx git.package.patch`): add `index.d.cts` (the same declarations) and point `exports.require.types` at it
- **B. a tsconfig switch**: `module` `node20` / `nodenext`
- **C. per-site**: `with { 'resolution-mode': 'import' }` on the 13 type imports, plus some other move for the 8 value imports
- **D. pin typescript 5 + `module: commonjs`**

## .taken: A

- B is **disproved by measurement**. `node20` keeps all 21 errors. `moduleResolution: node20` is rejected (TS6046). `nodenext` gives 24 errors. and the practice would overwrite any of them on the next upgrade
- C clears only the 13 type imports. TS offers no attribute for a value import under `node16`, so C forces a `require()` or a suppression for the other 8, which hides the cause
- D fights the org practice, and every upgrade would re-apply typescript 7
- A fixes the defect where it lives (the package's types condition), in one place per package, and the declarations stay true to the runtime. `git.package.patch get` reports a stale patch, and tsc goes loud if one is skipped, so pnpm's `ignorePatchFailures: true` cannot hide one silently

## .rework: clean

`rhx git.package.patch del --package <pkg> --mode apply` per package. no caller changes, since the imports stay as written.

## .confidence: 70%

why low:
- a patch is upkeep: each middy bump must re-check it, though middy 4.x is its last CJS line, so bumps are rare
- the human may prefer the upstream route (middy v5+ is ESM-only) or a repo-wide ESM move, both out of this upgrade's scope

## .where

`patches/@middy__*`, `package.json` `pnpm.patchedDependencies`

## .verdict

awaits the human's review
