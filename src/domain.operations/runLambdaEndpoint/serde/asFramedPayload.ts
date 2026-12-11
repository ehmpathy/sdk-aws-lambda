import type { LambdaEndpointDialect } from '@/src/domain.objects/LambdaEndpointDialect';
import { assertLambdaAuthFitsFrame } from '@/src/domain.operations/lambdaAuth/assertLambdaAuthFitsFrame';
import { asContempFrame } from '@/src/domain.operations/lambdaEndpointWire/frame/asContempFrame';

/**
 * .what = casts an event into the payload frame a given dialect sends
 * .why = the endpoint reads the FRAME to decide the dialect — `getIsWrappedPayload`
 *        checks for exactly `{ event, trail }` — so the frame IS the declaration.
 *
 * | dialect | the frame emitted | getIsWrappedPayload |
 * |---------|-------------------|---------------------|
 * | contemp | `{ event, trail }` | true  → contemp envelope |
 * | ancient | the event, untouched | false → ancient envelope |
 *
 * 🔴 .the one knob
 *
 * F9 names an open bound in the vision: the frame is driven by `trail:` and the
 * dialect is declared by `struct.payload` — **two knobs, one fact**, so they can
 * be set to disagree, and that design admits a contemp envelope under an ancient
 * return type.
 *
 * this closes it by DERIVATION: `struct.payload` is the only declaration, and the
 * frame follows from it. `trail` supplies the exid and never the dialect. so the
 * disagreement is unrepresentable rather than policed
 * (rule.prefer.prevent-over-correct, rung 1).
 *
 * 🔴 .ancient drops the trail, exactly as the wire does
 *
 * `askLambdaEndpoint.ts:74-77` sends `input.event` and nothing else on the ancient
 * dialect — the trail does not travel. this matches it verbatim.
 *
 * ⚠️ ancient never merges `{ ...event, trail }` for a caller that carries an exid
 *    — a shape `invariant.payload-format-compat` does describe, and that **no
 *    caller in this sdk ever sends**. that merge is backcompat nobody asked for,
 *    it makes the referenced boundary disagree with the wire, and it costs two
 *    defensive branches.
 */
export const asFramedPayload = (input: {
  event: unknown;
  trail: { exid?: string } | null;
  dialect: LambdaEndpointDialect;
  /**
   * .what = the signed token, placed in the contemp frame beside the trail
   * .note = optional, and absent on a caller with no signer, so that frame stays two keys
   */
  auth?: { token: string } | null;
}): unknown => {
  // the sink guard: a token the ancient dialect cannot carry is refused here, never dropped, so no
  // caller of this operation can skip it
  assertLambdaAuthFitsFrame({
    hasAuth: Boolean(input.auth),
    carrier: 'wrapper',
    dialect: input.dialect,
    slug: null,
  });

  // contemp: the wrapper IS the declaration. an absent exid is legal —
  // genTrailMiddleware generates one, exactly as it does for askLambdaEndpoint.
  //
  // .note = both emitters build the frame through `asContempFrame`, so they cannot diverge
  if (input.dialect === 'contemp')
    return asContempFrame({
      event: input.event,
      exid: input.trail?.exid ?? null,
      auth: input.auth ?? null,
    });

  // ancient: the event crosses untouched. no wrapper, so getIsWrappedPayload stays
  // false and the endpoint answers in the dialect the caller declared. a token cannot ride
  // it, so the sink guard above refuses a signer here, and it is never dropped.
  return input.event;
};
