#!/usr/bin/env bash
######################################################################
# .what = scan every changed file (staged, modified, untracked;
#         gitignore honored) with the timestamp hook's own patterns,
#         and list every hit at once
#
# .why  = .husky/check.timestamps.sh halts on the FIRST staged hit, so
#         a changeset with many stamps costs one failed commit per file.
#         this runs the same patterns over the whole changeset, early
#
# usage:
#   rhx check.timestamps.sweep              # the changeset: staged + modified + untracked
#   rhx check.timestamps.sweep --scope all  # every tracked file: the latent set the hook
#                                           # meets on each file's next edit
#
# guarantee:
#   - every top-level pattern assignment is read from the hook itself,
#     never copied, so the two cannot drift on what a clock time is
#   - no path is skipped: the hook has zero exemptions, and so does this
#   - the duration strip mirrors the hook's (sed, group 1 kept, bytes)
#   - exit 0 = clean, 2 = a clock time found (each listed), 1 = malfunction
######################################################################
set -euo pipefail

# read the scope: changes (default) or all tracked files
SCOPE="changes"
while [ $# -gt 0 ]; do
  case "$1" in
    --scope)
      SCOPE="${2:-}"
      shift 2
      ;;
    # args rhachet passes to every skill it dispatches; not ours to read
    --skill | --repo | --role)
      shift 2
      ;;
    --help | -h)
      sed -n '2,23p' "$0"
      exit 0
      ;;
    *)
      printf '✋ ConstraintError: unknown option %s\n   └─ fix: rhx check.timestamps.sweep [--scope changes|all]\n' "$1" >&2
      exit 2
      ;;
  esac
done
if [ "$SCOPE" != "changes" ] && [ "$SCOPE" != "all" ]; then
  printf '✋ ConstraintError: --scope must be changes or all, got %s\n' "$SCOPE" >&2
  exit 2
fi

HOOK=".husky/check.timestamps.sh"
if [ ! -f "$HOOK" ]; then
  printf '💥 MalfunctionError: %s not found; run from the repo root\n' "$HOOK" >&2
  exit 1
fi

# load the hook's top-level assignments (each a literal or a printf), in order, so every
# composed form (H24, FORM_*, TIMESTAMP_PATTERN, DURATION_PATTERN) is defined
if ! PATTERNS=$(grep -E '^[A-Z][A-Z0-9_]*=' "$HOOK"); then
  printf '💥 MalfunctionError: could not read the patterns from %s\n' "$HOOK" >&2
  exit 1
fi
eval "$PATTERNS"
if [ -z "${TIMESTAMP_PATTERN:-}" ] || [ -z "${DURATION_PATTERN:-}" ]; then
  printf '💥 MalfunctionError: %s declares no TIMESTAMP_PATTERN or DURATION_PATTERN\n' "$HOOK" >&2
  exit 1
fi

# collect changed files: staged + tracked modifications + untracked, gitignore honored
if ! STAGED=$(git -c core.quotepath=off diff --cached --no-renames --name-only --diff-filter=ACMT); then
  printf '💥 MalfunctionError: git diff --cached failed\n' >&2
  exit 1
fi
if ! UNSTAGED=$(git -c core.quotepath=off ls-files --modified --others --exclude-standard); then
  printf '💥 MalfunctionError: git ls-files failed\n' >&2
  exit 1
fi
FILES=$(printf '%s\n%s\n' "$STAGED" "$UNSTAGED" | sort -u)
if [ "$SCOPE" = "all" ]; then
  if ! TRACKED=$(git -c core.quotepath=off ls-files); then
    printf '💥 MalfunctionError: git ls-files failed\n' >&2
    exit 1
  fi
  FILES=$(printf '%s\n%s\n' "$FILES" "$TRACKED" | sort -u)
fi

FOUND=0
while IFS= read -r file; do
  [ -n "$file" ] || continue
  [ -f "$file" ] || continue

  # skip a binary file, as the hook's `grep -I` does
  LC_ALL=C grep -Iq . "$file" || continue

  # strip iso durations, then scan; grep exits 1 on no match, 2 on a fault
  stripped=$(LC_ALL=C sed -E "s/$DURATION_PATTERN/\1/g" "$file")
  status=0
  match=$(printf '%s\n' "$stripped" | LC_ALL=C grep -nIE "$TIMESTAMP_PATTERN") || status=$?
  if [ "$status" -gt 1 ]; then
    printf '💥 MalfunctionError: grep faulted on %s\n' "$file" >&2
    exit 1
  fi

  # list each hit by line number only, since a line may also carry a key
  if [ -n "$match" ]; then
    FOUND=1
    while IFS= read -r hit; do
      printf '   ├─ %s:%s\n' "$file" "${hit%%:*}"
    done <<<"$match"
  fi
done <<<"$FILES"

if [ "$FOUND" -eq 1 ]; then
  printf '✋ ConstraintError: clock times found (scope: %s, listed above); build each at runtime, or mask it (e.g. [timestamp])\n' "$SCOPE" >&2
  exit 2
fi
printf '🐢 clean — no clock time in any file (scope: %s)\n' "$SCOPE"
