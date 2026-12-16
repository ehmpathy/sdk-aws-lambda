# F5 — the sdk names the slot `ContextOfAuth<TAuth>`; the payload shape is the adopter's

- **fork.** the sdk exports a fixed auth shape (`{ user }`) · or a generic slot whose shape each endpoint declares
- **taken.** a generic slot, `ContextOfAuth<TAuth> = { auth: TAuth }`, the peer of `ContextLogTrail`. the sdk is public and used by many orgs; a fixed `{ user }` shape would bake one org's auth into it
- **rework.** clean — a type alias
- **confidence.** 95%. the commander ruled the label and the shape on #93 (r4946363779, r4946399646): a context type is named `Context*`, and its value nests under its own key, so `ContextOfAuth = { auth: { user: { uuid } } }`; `AuthContext` and a top-level `{ user }` are both unqualified
- **where.** `src/domain.objects/ContextOfAuth.ts`, `src/index.ts`
- **verdict.** ruled: `ContextOfAuth<TAuth> = { auth: TAuth }`; an adopter's own alias keeps the `Context` prefix (e.g. `ContextAuthOfSurfSchool`)
