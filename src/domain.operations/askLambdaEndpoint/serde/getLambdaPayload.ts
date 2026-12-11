import { asContempFrame } from '@/src/domain.operations/lambdaEndpointWire/frame/asContempFrame';

/**
 * .what = transforms event and trail context into lambda payload
 * .why = lambda invocations need trail context for distributed trace
 *
 * .note = the frame shape lives in `asContempFrame`, shared with the in-process emitter
 */
export const getLambdaPayload = <TEvent>(input: {
  event: TEvent;
  trail: { exid: string };
  auth?: { token: string } | null;
}): {
  event: TEvent;
  trail: { exid?: string };
  auth?: { token: string };
} =>
  asContempFrame({
    event: input.event,
    exid: input.trail.exid,
    auth: input.auth ?? null,
  });
