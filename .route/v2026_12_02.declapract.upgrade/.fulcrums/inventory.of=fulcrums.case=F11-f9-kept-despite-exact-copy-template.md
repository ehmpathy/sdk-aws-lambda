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

awaits the human's review.
