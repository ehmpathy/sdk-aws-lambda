import { getIsWrappedPayload } from './getIsWrappedPayload';

/**
 * .what = the invoke as it arrived, with the live auth token cut from the frame
 * .why = the envelope's `_.raw` is the one place a handler reads the wire frame. a bearer token
 *        there replays against this function until it expires, and a handler that logs its event
 *        writes it into a log. the verify step reads the token from the context, never from `_.raw`
 *
 * .note = only a frame is cut; a flat body with an `auth` key of its own is the caller's data and
 *         stays whole
 */
export const asEventOnwireRedacted = (input: { onwire: unknown }): unknown => {
  if (!getIsWrappedPayload(input.onwire)) return input.onwire;
  if (!input.onwire.auth) return input.onwire;
  return { event: input.onwire.event, trail: input.onwire.trail };
};
