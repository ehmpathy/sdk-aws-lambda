import type { LambdaAuthCaller } from '@/src/domain.objects/LambdaAuthContext';

/**
 * .what = the event a response cache keys on, with the caller's claims joined in where a signer is set
 * .why = the claims are part of the call's identity. a response cached for one caller must never be
 *        served to another, so two callers with one event get two keys
 *
 * .as = the event is typed by the caller's request shape, and the key reads it as a record, so the
 *       cast asserts only what `getAskLambdaCacheKey` already does with an event today
 * .removal = removable when `getAskLambdaCacheKey` takes an unknown event
 */
export const getAskLambdaCacheKeyEvent = (input: {
  event: unknown;
  auth: LambdaAuthCaller | null;
}): Record<string, unknown> =>
  input.auth
    ? { event: input.event, authClaims: input.auth.claims }
    : (input.event as Record<string, unknown>);
