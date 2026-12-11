/**
 * .what = whether a request's event is the envelope `{ payload, _ }` the validation middleware writes
 * .why = a middleware that reads the validated payload refuses loud when validation has not run,
 *        since a raw body that happens to carry a `payload` key would otherwise pass for it
 */
export const isAskEventEnvelope = (input: { event: unknown }): boolean =>
  typeof input.event === 'object' &&
  input.event !== null &&
  'payload' in input.event &&
  '_' in input.event;
