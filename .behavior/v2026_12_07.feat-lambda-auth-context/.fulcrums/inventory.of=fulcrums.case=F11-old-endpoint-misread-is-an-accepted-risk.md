# F11 — an old-sdk endpoint's silent misread is an accepted risk

## .the fork

a caller that forwards `auth` to an endpoint on a released sdk (v0.8.2 or earlier) sends a three-key frame that endpoint cannot unwrap. if its input schema has a required field, it refuses, loud (c16). if not, it reads the whole frame as its input, silent (c17).

- **a — accept and name it.** the frame is `{ event, trail, auth }`. c17 is kept off by the adoption order (F10: the endpoint upgrades first) and the release note. it is recorded as a002
- **b — carry `auth` inside `trail`.** the frame keeps two keys, so an old endpoint unwraps it. sdk-logs rebuilds the trail as `{ exid, stack }` (`genContextLogTrail.ts:44-45`), so an old endpoint drops the auth and serves as today: c17 and c16 both become c5. a new endpoint reads `trail.auth` before that rebuild
- **c — a frame shape that every old endpoint refuses loud.** none exists: an old endpoint either unwraps a frame or passes it through as input

## .taken

a. `auth` is a different concept from the trail (who asked, versus how the call travels). to put it in the trail would overload a term the whole org reads, and would make every trail reader a possible auth reader. the risk it removes is reachable only by a skipped rollout step.

## .rework

clean. the choice lives in the frame builder and its unwrap, one file each, and no code is written yet. b is a swap of where the key sits.

## .confidence

75%. b is an honest rival: it trades one overloaded term for the removal of a silent failure, and a commander who weighs silent misreads above term hygiene would pick it.

## .where

`1.vision.experience.case=_.md` c16, c17 · `1.vision.experience.case=4.old-and-new-meet.md` · `1.vision.yield.md` a002 · `1.vision.experience.dimensions.md` design invariants

## .verdict

open, for the commander.
