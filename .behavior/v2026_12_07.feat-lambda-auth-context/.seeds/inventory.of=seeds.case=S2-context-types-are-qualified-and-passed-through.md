# seed S2 — context types are qualified, and context is passed through

## .said

demo as ContextAuth

and dispatch a rule that forbids context interfaces without the Context prefix

---

why wouldnt it be just a clear passthrough of context

given ContextOfAuth === { auth: { user: { uuid }} ?

teach reasonable examples

also, forbid unqualified contexts; unqualified interface label and shape. AuthContext, forbidden -> ContextOfAuth ;

ContextOfAuth { user: { uuid } } -> forbidden, => ContextOfAuth { auth: { user: { uuid } }

## .settled

- a context type is named with the `Context` prefix; `AuthContext` is unqualified
- a context type nests its value under its own key: `ContextOfAuth = { auth: { user: { uuid } } }`, never `{ user: { uuid } }` at the top
- since the caller's context already carries `auth`, the call is a clear passthrough of that context, never a rebuilt `{ ...context, auth }`
- examples teach a realistic shape
- a rule that forbids unqualified context labels and shapes is dispatched upstream

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the solution sample: `ContextAuthOfSurfSchool`, a passthrough, a realistic example |
| `1.vision.experience.case=1`, `case=7` | the forward is a passthrough |
| `.fulcrums/` F5 | ruled |
| ehmpathy/rhachet-roles-ehmpathy | a radio task for the mechanic rule |
