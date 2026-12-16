# F12 — the first take's jwt code is reverted to main, not scrubbed in place

- **the fork.** the branch carried the first take's jwt verify code, and its tests and snapshots named private domain terms. scrub each name in place · or revert `src`, `blackbox`, and `readme.md` to main
- **taken.** revert. the forward design (F8) removes that code anyway, and the route sits at vision, so no stone owes it yet. a scrub would polish code the execution stone deletes
- **cost.** the branch diff against main in `src` is empty until execution; `simple-jwt-auth` leaves `package.json` with it (F8)
- **rework.** clean: the first take stays in git history and in `.archive/`
- **confidence.** 90%. the one doubt: a reviewer may want the first take's code visible on the pr; the archive and history keep it
- **where.** `src/`, `blackbox/`, `readme.md`, `package.json`
