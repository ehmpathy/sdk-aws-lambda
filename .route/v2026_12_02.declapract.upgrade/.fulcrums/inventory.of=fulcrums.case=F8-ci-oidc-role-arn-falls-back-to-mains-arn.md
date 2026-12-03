# F8 — the ci oidc role arn falls back to main's demo-account arn

## .the fork

the upgraded `test.yml` and `publish.yml` read `${{ vars.CREDS_CICD_AWS_PREP_OIDC_ROLE_ARN }}`. this repo has no such variable (repo variables: none; org variables visible: three app ids), so the input is empty, `configure-aws-credentials` is skipped, and every aws suite fails in ci. main hardcoded `arn:aws:iam::805192865516:role/ehmpathy-demo-oidc`.

| option | verdict |
|---|---|
| A. `vars.CREDS_CICD_AWS_PREP_OIDC_ROLE_ARN \|\| '<main's arn>'` in both workflows | **taken** |
| B. set the repo variable live (`gh variable set`) | refused: a settings write no declaration captures; declastruct-github declares org variables only |
| C. declare an org variable for this repo | refused: an org-level change in another repo's provision, not this route's call |
| D. hardcode main's arn and drop the variable | refused: forks the template line; A keeps the variable seam live |

## .why A

it behaves exactly as main did, and it yields to the variable the day one is supplied, with no further edit.

## .rework — clean

once a variable exists (repo or org), drop the `|| '…'` tail on two lines.

## .confidence — 80%

the practice may intend every repo to supply the variable, so a fallback could read as a fork. a human with org admin may prefer C.

## .verdict

awaits the human's review.
