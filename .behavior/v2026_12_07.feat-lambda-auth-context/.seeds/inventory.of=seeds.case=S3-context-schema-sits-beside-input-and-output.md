# seed S3 — the context schema sits beside input and output

## .said

wouldnt `schema: { input: schemaOfInput, output: schemaOfOutput, context: { auth: schemaOfContextAuth } }` make more sense? i.e., whatever is inside context is an extension of the context . wouldnt that break less symmetry and conform to the intent more?

forbid broken frame intents going forward and dispatch that upstream into rhachet roles ehmpathy, to the mechanic

---

where context is an optional, that allows extension of enforcement and propagation. know what i mean?

## .settled

- the endpoint declares `schema: { input, output, context: { auth } }`; a top-level `auth: { schema }` option breaks the symmetry of the contract
- what the handler reads from context is an extension of its context, so it is declared under `schema.context`
- `schema.context` is optional, and each key in it extends both enforcement (the endpoint parses it) and propagation (the caller forwards it)
- a rule that forbids broken frame intents is dispatched upstream to the mechanic in rhachet-roles-ehmpathy

## .landed

| where | what |
|---|---|
| `1.vision.yield.md` | the solution sample and the contract table |
| `1.vision.experience.*` | `schema.context.auth` in place of `auth: { schema }` |
| `.fulcrums/` F2 | location ruled |
| ehmpathy/rhachet-roles-ehmpathy | a radio task for the mechanic rule |
