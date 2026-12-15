# F2 — scope shrinks to the cache fix + its tests

## .the fork
the wish (via #92) asks this repo, sdk-environment, and the svc-proknow exclude to move off the cyclic with-simple-cache. most of it already landed:

- `sdk-aws-lambda@0.8.2` on npm pins `with-simple-cache@0.17.3` (`npm view sdk-aws-lambda@0.8.2 dependencies`)
- `sdk-environment@0.1.5`, its prod dep, pins `0.16.2`; the options → wrapper back edge is absent there, as in 0.17.3, and present in 0.15.1
- `.dpdmrc.yaml` has `exclude: []`, and `test:lint` passes on this branch

## .taken
this route builds only what is unmet: `asCachedExecutor` works on the 0.17 api, proven by tests, released as a patch. no sdk-environment change. the svc-proknow exclude drop is the shepherd's step (roadmap M3.2.6B), once it takes `0.8.3`.

## .rework
clean. a widened scope adds a peer-repo dispatch; no work here depends on the narrower read.

## .confidence — 90%, why not higher
the wish names sdk-environment by way of #92. if the wisher wants a sdk-environment bump to 0.17 for uniformity (not for cycles), that is a peer dispatch this route did not send.

## .verdict
open
