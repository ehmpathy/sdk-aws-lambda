# sdk-aws-lambda

a simple and opinionated sdk for aws lambda. define endpoints, ask endpoints, trace calls across them.

# installation

```sh
npm install --save sdk-aws-lambda
```

# usage

## define an endpoint

one family, one leaf per trigger:

| leaf | trigger |
|---|---|
| `genLambdaEndpoint.forAsk` | a direct invoke, e.g. via `askLambdaEndpoint` |
| `genLambdaEndpoint.forApiGateway` | http, via api gateway |
| `genLambdaEndpoint.forSqs.perRecord` | one queue message per invoke |
| `genLambdaEndpoint.forSqs.perBatch` | a whole queue batch per invoke |

### genLambdaEndpoint.forAsk

a direct invoke, e.g. from `askLambdaEndpoint`.

```ts
import { genLambdaEndpoint } from 'sdk-aws-lambda';

export const handler = genLambdaEndpoint.forAsk(
  {
    schema,
    invoke: async ({ payload }, { log }) => {
      // payload is the validated body; log has trail context from caller
    },
  },
  { log }, // optional, auto-generated otherwise
);
```

### genLambdaEndpoint.forApiGateway

http, via api gateway.

```ts
import { genLambdaEndpoint, asApiGatewayResponseSchema } from 'sdk-aws-lambda';

export const handler = genLambdaEndpoint.forApiGateway({
  schema: {
    input: z.object({
      headers: z.object({ authorization: z.string() }), // optional key — omit to validate no header
      payload: z.object({ to: z.string() }),
    }),
    output: asApiGatewayResponseSchema({ body: z.object({ sent: z.boolean() }) }),
  },
  invoke: async ({ headers, payload }, context) => ({
    body: await sendMessage({ to: payload.to, authorization: headers.authorization }, context),
  }),
});
```

`headers` keys are lowercased. `event` carries six keys:

| key | holds |
|---|---|
| `method` | the http method |
| `headers` | the request headers |
| `payload` | the body |
| `codec` | `{ base64 }` — how the body arrived |
| `params` | `{ path, query }` — the url parameter bags |
| `_` | `{ raw }` — the wire event before reconciliation |

⇒ zoom in: [headers](./.agent/repo=.this/role=any/briefs/domain.terms/headers.md) ·
[event](./.agent/repo=.this/role=any/briefs/domain.terms/event.md)

#### the wire response

a handler owns its **exact wire response** — any status, any headers, any body, or none at all.
return an `ApiGatewayResponse`, and it reaches the wire as written.

```ts
export const handler = genLambdaEndpoint.forApiGateway({
  schema: {
    input: z.any(),                                       // a twilio form blob
    output: asApiGatewayResponseSchema({ body: z.undefined() }), // carries no body
  },
  invoke: async () => ({ status: 204 }),                  // 204, no body
});
```

| return | wire |
|---|---|
| `{ body: x }` | 200 + json — the convenient default |
| `{ status: 204 }` | 204, no body, **no `content-type`** |
| `{ status: 308, headers: { Location } }` | a redirect |
| `{ headers: { 'Content-Type': 'text/xml' }, body: xml }` | your bytes, verbatim |
| `{}` | ⛔ a **compile error** — at least one key is required |

set a `Content-Type` yourself and the serializer stands aside, so xml/text reach the wire
byte-identical. omit it with a body and you get `application/json`.

#### the body-less response

`schema.output` describes what `invoke` **returns** (the envelope), so
`asApiGatewayResponseSchema({ body })` wraps a body schema into it.

for a response that carries **no body at all** — a 204, a redirect — declare the body
`z.undefined()`:

<!-- prettier-ignore -->
| you declare | the published `body` slot | reads as |
|---|---|---|
| `z.undefined()` · `z.void()` · `z.never()` | `{ "not": {} }` | **"no body is ever carried"** |
| `z.any()` · `z.unknown()` | `{}` | ⛔ the rubber-stamp — every value reads as valid |
| `z.null()` | `{ "type": "null" }` | ⛔ claims the wire carries the four bytes `null` |

all of them behave identically at **runtime**: each accepts `{ status: 204 }` and each still refuses
an accidental `{ body: 'oops' }`. only the published contract differs, which is why the wrong choice
ships green.

### genLambdaEndpoint.forSqs

a queue, one leaf per cardinality.

```ts
// one message per invoke — requires batchSize: 1
export const handler = genLambdaEndpoint.forSqs.perRecord({
  schema: {
    input: z.object({
      headers: z.object({ source: z.string().optional() }), // message attributes
      payload: z.object({ orderId: z.string() }),
    }),
  },
  invoke: async ({ payload, headers }, context) =>
    fulfilOrder({ orderId: payload.orderId, source: headers.source ?? null }, context),
});

// a whole batch per invoke — name the records that succeeded
export const handler = genLambdaEndpoint.forSqs.perBatch({
  schema: { input: z.object({ payload: z.object({ orderId: z.string() }) }) },
  invoke: async ({ records }, context) => {
    const succeeded = [];
    for (const record of records) {
      await fulfilOrder({ orderId: record.payload.orderId, source: null }, context).then(
        () => succeeded.push(record),
        () => null, // unreported, so sqs retries it
      );
    }
    return { successes: succeeded };
  },
});
```

`perBatch` fails safe: any record neither returned in `successes` nor refused by the schema is
retried, and an answer the sdk cannot read retries the whole batch. its event source must declare
`functionResponseTypes: ['ReportBatchItemFailures']`.

a caller fault is never retried. a message the schema refuses, or a `ConstraintError` (or
`BadRequestError`) a `perRecord` handler throws, logs `sqs.record.refused` at warn and is deleted,
with no dead-letter entry. to retry a fault, throw a `MalfunctionError`; every other throw redrives.
a peer's refusal of a request the handler composed is the handler's own fault, so it redrives too
(see [when the endpoint refuses the request](#when-the-endpoint-refuses-the-request)).

- `sqs.record.refused` carries the full message as delivered (`message`: body, attributes, queue
  arn), so an operator can requeue it from the log. alarm on its volume: a schema bug of ours
  deletes messages, and no dead-letter queue holds them
- `sqs.record.invalid` (error) marks a schema callback that threw a fault of ours; that record retries
- a `perBatch` handler throw redrives the whole batch, refused records too. to drop a record, return
  it in `successes`, and log it yourself. when the schema refuses every record, the handler gets
  `records: []`
- to test a refusal: the invoke succeeds with no answer, so assert the handler did not run and spy
  `console.warn` for `sqs.record.refused`

⇒ zoom in: [records](./.agent/repo=.this/role=any/briefs/domain.terms/records.md)

### an sns or kinesis endpoint

`asLambdaEventSchema` gives `forAsk` the schema of the event aws delivers, and optionally the schema
of the message inside it. one argument validates the envelope and the message, decoded in place:

```ts
import { asLambdaEventSchema, genLambdaEndpoint } from 'sdk-aws-lambda';

export const handler = genLambdaEndpoint.forAsk({
  schema: {
    input: asLambdaEventSchema.fromSns({ payload: schemaOfSesNotice }), // Message: json → validated
    output: z.void(),
  },
  invoke: async ({ payload }, context) =>
    handleSesNotice({ notice: payload.Records[0]!.Sns.Message }, context), // typed, no JSON.parse
});
```

| call | the handler reads | the handler accepts |
|---|---|---|
| `fromSns()` | `SNSEvent`, as sent | `SNSEvent` |
| `fromSns({ payload })` | `SnsEventDecoded<X>`: `Records[].Sns.Message` decoded | `SNSEvent` |
| `fromKinesis()` | `KinesisStreamEvent`, `data` still base64 | `KinesisStreamEvent` |
| `fromKinesis({ payload })` | `KinesisStreamEventDecoded<X>`: `Records[].kinesis.data` base64-decoded | `KinesisStreamEvent` |

- the message is parsed as json by default. a text message (a log line, a csv row) sets
  `deserialize: { payload: false }`, and `payload` meets the utf8 string. a text stream left on the
  json default refuses every event; the refusal's issue names the opt-out
- a caller fault is acknowledged, never retried: a refusal by the schema, or a `ConstraintError` (or
  `BadRequestError`) your `invoke` throws, makes the invoke succeed, so sns does not retry it and
  kinesis advances the shard, outside a tumble window. no dead-letter queue or on-failure destination receives it. a
  `lambda.event.refused` warn line names the source, the cause, the issue paths, and the ids (sns
  `MessageId`, kinesis `eventID`), since the log is its only trace
- to retry, throw a `MalfunctionError` (or any other error): the invoke fails. for sns, lambda's
  async invoke retries it (twice by default), then hands it to the function's on-failure
  destination or dead-letter queue; for kinesis, the batch retries and the shard halts until it
  succeeds or the records expire. that holds for a plain `Error` a payload `.transform()` throws
  too, so a transform that cannot build its value should throw a `ConstraintError` to drop it
- alarm on the warn line's volume, e.g. a cloudwatch metric filter on the term
  `"lambda.event.refused"`, which matches under the text and the json log format alike: a schema
  bug of ours acknowledges every event, with no lambda error to alarm on
- on a wide kinesis batch, the line shows the first 100 ids and 20 issues, with `idsCount`,
  `issuesCount`, and `idLast` beside them, so it fits one cloudwatch event and still bounds the
  range to replay
- `.refine()`, `.describe()` and `.meta()` on the built schema keep its source, so its refusals still
  warn. a schema that wraps it (`.optional()`, `.nullable()`, `.default()`, `.transform()`,
  `.pipe()`, a union) is a new schema, so its refusals log at debug only, as any other `forAsk`
  caller's do. to check a whole batch, `.refine()` the built schema rather than wrap it
- kinesis `Records` may be empty (aws's own sample handlers guard it, and a tumble window's final
  invoke may carry none), so check its length before `Records[0]`. sns always delivers one
- kinesis response configs: under tumble windows, an answer with no `state` fails the invoke, so a
  refusal suspends the shard rather than advance it; under `ReportBatchItemFailures`, return
  `{ batchItemFailures }` from an envelope-only (`fromKinesis()`) handler to retry only the bad
  records, which also answers the whole-batch caution below
- ⚠️ **kinesis: one refused record refuses the whole batch**, good records included. for a stream of
  mixed quality, use `fromKinesis()` (envelope only) and judge each record in the handler. binary
  data (a KPL aggregate, cloudwatch-logs gzip) does not fit `payload` either: under
  `deserialize: { payload: false }` the bytes arrive as a mangled string a bare `z.string()`
  accepts, so use the envelope-only form for a binary stream, and constrain a text schema's form
  (e.g. a regex)
- **sqs has no `asLambdaEventSchema.fromSqs`**: use `genLambdaEndpoint.forSqs`, which validates each
  record's body and refuses a bad message alone, never with its batch. api gateway has no
  `fromApiGateway` on the same axis (`genLambdaEndpoint.forApiGateway` validates its own
  `schema.input`), and s3 has no `fromS3`, since an s3 notice carries a reference, never a payload
- one zod in your tree: a `payload` schema from another zod copy or major is a type error. pin one
  version via `pnpm.overrides.zod`
- in a test, pass `struct: { payload: 'ancient' }` to `runLambdaEndpoint.onReferenced` with an
  `asLambdaEvent.fromSns` / `fromKinesis` event: aws sends the bare event, so a refusal there answers
  the flat `{ errorMessage, errorType }` body prod meets. the contemp default frames a
  `{ event, trail }` wrapper aws never sends, and answers the nested `{ error: { class, … } }` body

## ask an endpoint

```ts
import { askLambdaEndpoint } from 'sdk-aws-lambda';

const result = await askLambdaEndpoint<TRequest, TResponse>(
  { which: { service: 'svc-jobs', function: 'getJobByUuid' }, event: { uuid } },
  { log, env: { access: 'prep' } },
);
```

the caller's `trail.exid` rides along, so logs correlate across the call.

### when the endpoint refuses the request

a peer that answers `ConstraintError` or `BadRequestError` (or an http 4xx) refuses the request **you
composed**. that is your malfunction, not your caller's fault, so the ask throws
`LambdaEndpointRefusedError`, a `MalfunctionError`. an api gateway endpoint then answers its caller a
500 with a `correlationId`, never a 400 the caller cannot fix, and logs the failure at error. the
message names the peer, its reason, and the fix.

where the request forwards your own caller's input verbatim, the refusal is your caller's to fix. opt
in per call, and the ask throws a `ConstraintError` instead:

```ts
await askLambdaEndpoint(
  { which, event, refusal: { as: 'ConstraintError' } },
  { log, env: { access: 'prep' } },
);
```

⚠️ upgrade from 0.7: a `catch (e) { if (e instanceof ConstraintError) … }` around an ask no longer
sees a peer refusal, with no compile error. catch `LambdaEndpointRefusedError`, or opt in where the
call forwards. in a `forSqs.perRecord` handler, a peer refusal now redrives the message, then
dead-letters it, unless the call opts in. a failed async invoke is retried by aws, and a retry
wrapper that retries a `MalfunctionError` retries a refusal too.

every failure an endpoint's chain observes logs `handler.output` at warn (a caller fault) or error
(all else), with its message and stack, where 0.7 logged it at debug. a warn-keyed alarm sees more
volume. one exception: a caller fault a `forSqs.perRecord` handler throws is acknowledged inside
the leaf, so the chain sees a success and writes `handler.output` at debug. its trace is the
`sqs.record.refused` warn line above.

a function generated by `genServiceSdk` takes the same opt as a third argument:
`svcJobs.getJob(event, context, { refusal: { as: 'ConstraintError' } })`. regenerate the sdk to get
the slot.

an http 429 is a throttle, not a refusal: it throws a `MalfunctionError` under either opt, with
`retry-after` in `metadata.headers`.

### ask an api gateway endpoint, over http

```ts
import { askLambdaEndpoint } from 'sdk-aws-lambda';

const { status, body } = await askLambdaEndpoint.viaApiGateway<TResponse>(
  { url: 'https://api.example.com/jobs', method: 'POST', body: { uuid } },
  { log },
);
```

takes the standard http request: `{ url, method, headers, body }`. an object `body` is sent as json.

it resolves `{ status, headers, text, body }`. a 4xx throws a `LambdaEndpointRefusedError` (or a
`ConstraintError`, with `refusal: { as: 'ConstraintError' }`); a 429 or a 5xx throws a
`MalfunctionError`, and a 5xx carries the `correlationId`. your trail rides the request, so the endpoint's
logs join yours.

any other http caller spreads the `x-trail-exid` header in to send the trail. the header also opts the
caller in to the contemp error body (`{ error: { class, … } }`); without it the endpoint answers the flat
`{ errorMessage, errorType }`:

```ts
import { asTrailExidHeaders } from 'sdk-aws-lambda';

await fetch(url, { headers: { ...asTrailExidHeaders({ trail: { exid } }) } });
```

## know who asked: a signed auth context

an endpoint reads its caller from a signed, verified token, never from the body.

**the caller signs.** pass `auth` in context; the sdk mints one es256 token per invoke, bound to the one function it targets, alive 60s:

```ts
await askLambdaEndpoint(
  { which: { service: 'svc-jobs', function: 'getJob' }, event: { which, for: { customerUuid } } },
  {
    log,
    env: { access: 'prod' },
    auth: {
      claims: { as: 'customer', customerUuid },
      signer: { issuer: 'svc-gateway', kid: 'svc-gateway.2026-12', privateKey: getAuthKeyPrivate },
    },
  },
);
```

**the endpoint trusts.** declare `auth` on `genLambdaEndpoint.forAsk`; the sdk verifies before validation, so `invoke` is never reached unverified:

```ts
export const handler = genLambdaEndpoint.forAsk({
  schema,
  auth: {
    trust: [{ issuer: 'svc-gateway', kid: 'svc-gateway.2026-12', key: getAuthKeyPublic }],
    claims: schemaOfCaller, // a zod schema; the handler gets the parsed claims
    covers: ({ payload, claims }) => payload.for.customerUuid === claims.customerUuid,
  },
  invoke: async ({ payload }, { log, auth }) => {
    // auth.claims is typed by schemaOfCaller, and is the only source of the caller
  },
});
```

- `key` and `privateKey` are a pem, or an async getter. the sdk calls the endpoint's `key` getter once per container, and a failed read is never cached. the caller's `privateKey` getter runs on each mint, so cache a secret-manager read inside the getter
- a rotation, or a second issuer, adds one `trust` entry, matched by `(issuer, kid)`
- `covers` is required: the body cannot outvote the signature. a body with no caller field declares `covers: () => true`

**the refusals.** `LambdaAuthRefusedError` (a `ConstraintError`) names a `reason` in its `details`:

| reason | the fault |
|---|---|
| `absent` | no token. the caller did not pass `auth`, or is an ancient caller with a flat body |
| `malformed` | the token is not a jwt |
| `forged` | the signature, issuer, `kid`, or algorithm does not match a trusted key |
| `expired` · `early` | outside the window, past a 5s skew. `early` names the signer's clock |
| `audience` | the token was minted for another function |
| `claims` | the claims do not fit the endpoint's schema |
| `contradicted` | the body names a caller the claims contradict |

an unreadable trust key is a `MalfunctionError`: the endpoint fails closed, and a fix lands at the next call.

🟡 **rollout order: upgrade the endpoint's sdk BEFORE any caller sends `auth` to it.** a pre-auth endpoint cannot unwrap a frame that carries `auth`. it refuses the call for its required fields, or, if every input field is optional, runs on an empty input. an upgrade alone is safe in either order: a caller with no signer sends the frame it always sent.

🟡 **the inverse bites too: declare `auth` on an endpoint only once every caller of it signs.** a declared endpoint refuses an unsigned call as `absent`, and a flat-body caller of the ancient dialect cannot sign at all. an endpoint with a caller outside your tree stays undeclared until that caller signs. the refusal of `audience` names both the audience the endpoint expected and the one the token carried, so an alias or stage that differs shows at once.

- `auth` rides a direct invoke only. `forApiGateway` and `forSqs` take no `auth`
- a signer with `struct: { payload: 'ancient' }` is refused, never sent unsigned
- a response cache keys on the claims too, so a response cached for one caller is never served to another
- a refusal never carries the token or a value from the claims

to test an authed endpoint, give the endpoint `entry` and the caller `signer` from a throwaway pair:

```ts
const { signer, entry } = await genLambdaAuthKeyPairForTest({ issuer: 'svc-gateway' });
const handler = genLambdaEndpoint.forAsk({ schema, auth: { trust: [entry], claims, covers }, invoke });
await runLambdaEndpoint.onReferenced({ handler, event, auth: { claims: { as: 'customer', customerUuid }, signer } });
```

## run an endpoint, in a test

| you call | you hold | a caller fault arrives as |
|---|---|---|
| `onReferenced` | the handler **function** | a **returned** envelope |
| `onSerialized` | the endpoint **slug** | a **thrown** error |

```ts
import {
  asLambdaEndpointErrorEnvelopeContemp,
  asLambdaEndpointOutput,
  runLambdaEndpoint,
} from 'sdk-aws-lambda';

// you hold the handler, so you see what it returned
const out = await runLambdaEndpoint.onReferenced({ event: { uuid }, handler });
expect(asLambdaEndpointOutput(out).found).toEqual(true);

// a caller fault RETURNS here — the lambda succeeded, it just rejected the request
const res = await runLambdaEndpoint.onReferenced({ event: { uuid: 'bad' }, handler });
expect(asLambdaEndpointErrorEnvelopeContemp(res).error.class).toEqual('ConstraintError');

// you hold the slug, so you are a caller — and the same fault THROWS
await expect(
  runLambdaEndpoint.onSerialized(
    {
      which: { service: 'svc-jobs', function: 'getJobByUuid' },
      event: { uuid: 'bad' },
      at: 'cloud', // or 'local' — look up the handler in serverless.yml
    },
    { log, env: { access: 'prep' } },
  ),
).rejects.toThrow(ConstraintError);
```

a malfunction throws on both. the util adds no `catch`.

`'local'` labels an escaped throw by its `.name`, as the aws runtime does. a `forAsk` or
`forApiGateway` endpoint answers a `ConstraintError` by class, so its caller reads a caller fault on
both loci. a raw handler's throw reads as its `.name` says: helpful-errors 1.7.3's `ConstraintError`
reads `'Error'`, so it arrives as a server fault, locally and on the cloud (cure: helpful-errors#47).

the return is a union — `TOutput | Envelope` — so read either arm through a narrow:

```ts
asLambdaEndpointOutput(res).scheduledAt;               // the handler's own output
asLambdaEndpointErrorEnvelopeContemp(res).error.class; // the envelope
```

each throws loud when the endpoint answered with the other shape, so neither needs an `as` cast.

### legacy handlers

`handler` is a plain `(event, context) => Promise<T>`, so an unmigrated handler works today — it
just needs its dialect declared:

```ts
await runLambdaEndpoint.onReferenced({
  event,
  handler: createStandardHandler({ logic }),
  struct: { payload: 'ancient' }, // required — see below
});
```

`struct.payload` frames what your handler **receives**, not only what it answers:

| dialect | your handler receives | your handler answers |
|---|---|---|
| `contemp` (default) | `{ event, trail }` — for an event built with `asLambdaEvent.fromApiGateway`, the event itself with an `x-trail-exid` header | the nested `{ error: { class, … } }` |
| `ancient` | the event, untouched | the flat `{ errorMessage, errorType }` |

a `genLambdaEndpoint` handler never notices — its middleware unwraps the frame first. a plain
handler does: under the contemp default it reads its own fields off a wrapper and finds them absent.

an api gateway endpoint is the exception: aws delivers its event unwrapped, so `runLambdaEndpoint`
carries the contemp opt-in in the event's `x-trail-exid` header instead of a wrapper. the endpoint a
`genLambdaEndpoint` builder returned declares which carrier it reads, so any event you hand it is
framed right: a built event, a spread copy, a hand-built or captured request.

the one road that holds no endpoint is `runLambdaEndpoint.onSerialized({ at: 'cloud' })`: it reads a
mark `asLambdaEvent.fromApiGateway` leaves on the event, so send the event as built. a copy (spread,
`structuredClone`, a json round trip) loses the mark and fails loud with the fix: pass the change to
`asLambdaEvent.fromApiGateway` (`headers`, `requestContext`, `path`, …) rather than a copy. a raw event
captured from aws goes through `struct: { payload: 'ancient' }` and arrives as sent, with any
`x-trail-exid` header it holds.

a `forApiGateway` endpoint adds `x-trail-exid` to its cors `allow-headers`, since a browser caller
that sends it triggers a preflight.

## build an event for a source

`asLambdaEvent` casts a payload into the envelope aws actually delivers, wire-faithful by default:

```ts
import { asLambdaEvent } from 'sdk-aws-lambda';

const event = asLambdaEvent.fromApiGateway({ body: { slug }, httpMethod: 'POST' });
const event = asLambdaEvent.fromSqs({ messages: [JSON.stringify(task)] });
//            asLambdaEvent.from$Source(...)   // sns, kinesis, s3 too

// override only what your test is about — the rest stay wire-faithful
const event = asLambdaEvent.fromApiGateway({
  body,
  requestContext: { identity: { sourceIp: '10.0.0.1' } },
});
```

## introspection

in `prep`, an endpoint returns its json-schema when asked with `{ introspect: 'schema' }`; in prod
it throws a `ConstraintError`. introspection runs ahead of the auth verify, since it answers the
schema and runs no handler, so an endpoint that declares `auth` still answers it with no token in
`prep`. `getOneLambdaContract` and `getAllLambdaContracts` collect them for sdk generation:

```ts
import { getAllLambdaContracts } from 'sdk-aws-lambda';

const contracts = await getAllLambdaContracts(
  { which: { service: 'svc-user' } },
  { env: { access: 'prep', region: 'us-east-1' } },
);
// { getUser: {...schema}, getSettings: {...schema} }
```

## validate the input only

`schema.output` is required. for an endpoint that returns no value, declare `z.void()`:

```ts
export const handler = genLambdaEndpoint.forAsk(
  {
    schema: { input: inputSchema, output: z.void() },
    invoke: async ({ payload }, context) => { await doTheWork({ job: payload }, context); },
  },
  { env: { access: 'prep' } },
);
```

`z.void()`, `z.undefined()`, `z.null()` and `z.never()` each publish an honest contract. avoid
`z.any()` and `z.unknown()` — they publish `{}`, which tells a caller that **any** value is valid.

## domain objects at the border

declare a domain object in the schema and `invoke` receives the **instance**, not the plain object
zod yields. no `as` cast, no per-field rebuild:

```ts
import { Surfer } from './domain.objects/Surfer';

export const handler = genLambdaEndpoint.forAsk(
  {
    schema: { input: z.object({ surfer: Surfer.contract() }), output: z.void() },
    invoke: async ({ payload }, context) =>
      bookSurfLesson({ surfer: payload.surfer }, context), // payload.surfer instanceof Surfer
  },
  { env: { access: 'prep' } },
);
```

`X.contract()` reaches every depth — not the top level alone:

```ts
schema: {
  input: z.object({
    surfer: Surfer.contract(),                       // depth 0
    signup: z.object({                               // a PLAIN wrapper...
      spot: SurfSpot.contract(),                     //   ...and the dobj one level under it
    }).nullable(),
    boards: z.array(Surfboard.contract()),           // every element of the array
    report: WaveReport.contract(),                   // its `static nested` rebuilds `report.spot`
  }),
  output: z.void(),
},
```

a value that fails the domain object's own constructor **fails loud at the border** and never reaches
`invoke` half-built.

what a caller of your generated cross-service sdk sees is the **wire** shape —
`{ surfer: { uuid, name } }` — never the instance. the two differ by design: the wire is what
crosses, the instance is what you hold once through.

two syntax notes:

```ts
// a dobj that names ITSELF must defer, per js class-field order
static schema = z.object({ replies: z.array(z.lazy(() => Comment.contract())) });

// .ref() goes on the raw contract, before any chain
z.object({ rider: Surfer.contract().ref('primary') }).optional()
```

# features

- **genLambdaEndpoint** — define endpoints with validation, log capture, error classification
  - `genLambdaEndpoint.forAsk()` — direct invoke
  - `genLambdaEndpoint.forApiGateway()` — http via api gateway, with full wire-response control
  - `genLambdaEndpoint.forSqs.perRecord()` — one queue message per invoke
  - `genLambdaEndpoint.forSqs.perBatch()` — a whole queue batch per invoke, fail-safe
- **domain objects at the border** — `X.contract()` in a schema hands `invoke` real instances, at
  every depth, with no `as` cast (above)
- **askLambdaEndpoint** — ask another lambda with typed request/response, automatic trail propagation
- **runLambdaEndpoint** — run an endpoint from a test
  - `onReferenced()` — you hold the handler; a caller fault is **returned**
  - `onSerialized()` — you hold the slug; a caller fault **throws**. `at: 'cloud' | 'local'`
- **asLambdaEvent** — cast a payload into the envelope aws delivers, wire-faithful by default
  - `fromApiGateway()`, `fromSqs()`, `fromSns()`, `fromKinesis()`, `fromS3()`
- **asLambdaEventSchema** — the zod schema of the event aws delivers, with an optional message schema
  - `fromSns()`, `fromKinesis()`; sqs is served by `genLambdaEndpoint.forSqs`
- **trace-id propagation** — pass `log`, and `trail.exid` threads through the lambda-to-lambda call
  chain. http and sqs triggers mint a fresh `exid` per invoke
- **signed auth context** — pass `context.auth = { claims, signer }` and the endpoint reads its
  caller from verified claims, never the body; forged or expired tokens are refused (above)
- **introspection** — expose json-schema via `{ introspect: 'schema' }` (prep only), collected by
  `getOneLambdaContract` / `getAllLambdaContracts` for sdk generation

# docs

design records, on github only — they ship in no tarball.

- [domain terms](./.agent/repo=.this/role=any/briefs/domain.terms/.readme.md) — `payload`, `headers`, `event`, `records`, `trail`, and the edge cases of each
- [run boundary](./.agent/repo=.this/role=any/briefs/define.lambda-endpoint-run-boundary.md) — serialized vs referenced, and why the error stance inverts
- [event source](./.agent/repo=.this/role=any/briefs/define.lambda-event-source.md) — which envelope each aws source wraps a payload in
- [wire response](./.behavior/v2026_08_03.feat-apigateway-wire-response/1.vision.yield.md) — how the api-gateway response contract was shaped
- [endpoint vocabulary](./.behavior/v2026_05_08.rename/1.vision.yield.md) — how `LambdaEndpoint` and its slug were named
