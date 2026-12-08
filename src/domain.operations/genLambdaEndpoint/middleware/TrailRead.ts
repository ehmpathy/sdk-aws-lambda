/**
 * .what = what a read of a request's carrier yields: the caller's trail, the opt-in, the event,
 *         and the token the caller carried
 * .why = every carrier read answers in this one shape, so a field added to the read lands once
 */
export type TrailRead<TEvent> = {
  exidFromPayload: string | null;
  unwrappedEvent: TEvent;
  isContempCaller: boolean;
  authToken: string | null;
};
