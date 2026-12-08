/**
 * .what = builds the contemp frame `{ event, trail, auth? }`
 * .why = one home for the frame's shape, so the wire emitter and the in-process emitter cannot diverge
 *
 * .note = the trail carries the exid and no other field. `auth` is placed only where the caller
 *         signed, so a caller with no signer sends the two-key frame it always sent
 */
export const asContempFrame = <TEvent>(input: {
  event: TEvent;
  exid: string | null;
  auth: { token: string } | null;
}): {
  event: TEvent;
  trail: { exid?: string };
  auth?: { token: string };
} => ({
  event: input.event,
  trail: input.exid ? { exid: input.exid } : {},
  ...(input.auth ? { auth: { token: input.auth.token } } : {}),
});
