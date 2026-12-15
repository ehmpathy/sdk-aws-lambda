# F10 — the flush-left metadata json in an error snapshot is the upstream render, kept as is

## .the fork
every error snapshot of this change embeds, inside `message`, a metadata json block that starts at column 0, so it reads as a peer of the snapshot object rather than as part of the `message` text. a peer reviewer (the snapshot-visual-blemishes lane) graded it a nitpick and named the cure on the product side.

options:
- **A. keep the render as the upstream writes it** — the snapshot is the contract of what a consumer meets, and `error.message` carries the block flush-left
- **B. indent the block in the test before the snapshot** — the snapshot then reads cleanly, and it no longer pins the text a consumer meets
- **C. change the message format upstream** — in `helpful-errors` and `with-simple-cache`, outside this repo

## .taken
A. the text is the message of an error from `helpful-errors` and `with-simple-cache`, not a message this repo builds. B would pin a different text than a consumer reads, and the snapshot earns its place by pinning the real text. C is the right place for a change, and it is a dream if the council wants it.

## .rework
clean. B is one helper; C is an upstream change.

## .confidence — 85%, why not higher
a reader of the snapshot file meets the block flush-left. the cost is a visual one, and the cure that fixes it only in the test would hide the render.

## .where
`src/domain.operations/askLambdaEndpoint/cache/__snapshots__/asCachedExecutor.test.ts.snap`; `blackbox/__snapshots__/local.askCache.acceptance.test.ts.snap`

## .verdict
open
