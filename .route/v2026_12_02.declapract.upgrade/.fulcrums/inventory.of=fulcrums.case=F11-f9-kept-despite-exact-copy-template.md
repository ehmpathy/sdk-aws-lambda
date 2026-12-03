# F11 — F9 kept, though it diverges from an exact-copy template

## .the fork

F9 sets the ec2 metadata bar on `useKeyrack`'s ci return. 3.4 found the practice pins the opposite: its `[case4]` clamp asserts the bar is `undefined` in ci, and the template has no `.declapract.ts`, so declapract checks it as an exact copy.

| option | verdict |
|---|---|
| A. keep F9; reseed the practice to adopt the ci bar | **taken** |
| B. revert F9; edit this repo's two env clamps to expect no bar in ci | refused: it weakens a clamp main carried on purpose (the bar was main's documented backstop), with no proof named that the bar is wrong |
| C. move the bar to a repo-owned setup file the template does not cover | refused for now: the jest env and prepare files are template-owned too (3.1); no repo-owned hook exists to put it in |

## .why A

ci is green with it, and the bar is the safer behavior. the practice's own reason to skip ci is a 60% scope guess with no verdict, not a measured one.

## .rework — clean

one block in `src/.test/useKeyrack.ts`; B is a two-line test edit if the practice rules the other way.

## .confidence — 65%, low because

the next upgrade reverts A by design, so A is only durable if the reseed lands. a reviewer may prefer B for lower upkeep.

## .where

`src/.test/useKeyrack.ts:256-263` vs `declapract-typescript-ehmpathy` `src/practices/tests-node/best-practice/src/.test/useKeyrack.ts:250` and its test `:548-567`.

## .verdict

**A, ruled 2026-12-03.** the human deferred to the driver's lean, and the lean is A, for three reasons:

- **A keeps a clamp; B weakens one.** the bar in ci is a behavior main kept on purpose, and two repo tests assert it. B would edit those tests to match the template, with no proof named that the bar is wrong (`rule.forbid.test-edit-without-named-proof`)
- **the practice's case for the skip is weak.** its fulcrum F10 rests at 60% with no verdict, and its vision says ci is skipped "as before", which is false for this repo. its own aha ("a test that passes on the wrong credentials is worse than a test that fails") argues for the bar
- **the revert is loud, not silent.** if the next upgrade lands before the reseed, the two ci clamps go red on the env bar by name, so the regression cannot ship unseen

the reseed (`dreams/v2026_12_03.reseed.upgrade-drops-ci-aws-auth-and-the-ci-metadata-bar.md`) is what makes A durable.
