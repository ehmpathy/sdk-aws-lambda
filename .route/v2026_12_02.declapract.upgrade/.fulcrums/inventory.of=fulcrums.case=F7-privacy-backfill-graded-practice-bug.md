# F7 — the privacy backfill on a published package, graded a practice bug

## .the fork

`implicit-package-privacy` writes `"private": true` where `private` is absent, and says it fails closed on purpose (`package.json.declapract.ts:15-16`). on this repo, a published npm package, that default blocks `npm publish` and makes provision-github derive a private repo.

| option | verdict |
|---|---|
| A. practice bug: the default should read a publish signal | **taken** |
| B. by design: fail closed, each repo declares `false` once | refused as the grade, though it is the documented intent |

## .why A

the harm lands on exactly the repos that publish, and each must learn it from a failed release or a repo gone private. a publish signal is cheap to read (`.publish-npm.yml`, `publishConfig`, the `npm-package` use case).

## .rework — clean

regrade one table line in `3.2.reflect.test.defects.yield.md` from practice bug to repo quirk. this repo's fix (`"private": false`) stands either way.

## .confidence — 75%

the practice owner chose fail-closed deliberately; they may judge a one-time explicit `false` an acceptable cost for safety.

## .verdict

awaits the human's review.
