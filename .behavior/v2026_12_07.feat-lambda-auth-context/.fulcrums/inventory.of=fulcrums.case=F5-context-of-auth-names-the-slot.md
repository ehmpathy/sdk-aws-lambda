# F5 — the sdk names the slot `ContextOfAuth<TAuth>`; the payload shape is the adopter's

- **fork.** the sdk exports a fixed auth shape (svc-frontdesk's `{ user }`) · or a generic slot whose shape each endpoint declares
- **taken.** a generic slot, `ContextOfAuth<TAuth> = { auth: TAuth }`, the peer of `ContextLogTrail`. the sdk is public and used by many orgs; a fixed `{ user }` shape would bake one org's auth into it
- **rework.** clean — a type alias
- **confidence.** 80%. the commander named `ContextOfAuth`; svc-frontdesk's main has `AuthContext` and no `ContextOfAuth` (`git.repo.get lines --words 'ContextOfAuth'` → 0, `AuthContext` → 42), so the term may be his name for the slot or for a shape not yet on main
- **where.** `src/domain.objects/ContextOfAuth.ts`, `src/index.ts`
