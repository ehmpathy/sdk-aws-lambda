/**
 * .what = wrapped payload format with event and trail
 * .why = askLambdaEndpoint sends this format for trail propagation
 *
 * .note = it lives at this common ancestor because THREE contexts touch the
 *   frame — `askLambdaEndpoint` emits it over the wire, `asFramedPayload` emits
 *   it in-process, and `getUnwrappedEventWithExid` reads it. a detector parked
 *   inside the reader forces both emitters to reach in
 *   (`rule.prefer.most-common-denominator`).
 */
export interface WrappedPayload<TEvent = unknown> {
  event: TEvent;
  trail: { exid?: string };
  /**
   * .what = the signed auth token, when the caller declared a signer
   * .why = it rides beside the trail, never inside it or the event
   */
  auth?: { token: string };
}

/**
 * .what = checks if auth has valid shape: an object that names a token string
 * .why = a frame is told from a flat event by its shape alone, so a stray `auth` key of another
 *        shape must read as no frame, and never as one with a token the verify step would refuse
 */
const isValidAuth = (auth: unknown): auth is { token: string } => {
  if (typeof auth !== 'object' || auth === null || Array.isArray(auth))
    return false;
  const keys = Object.keys(auth);
  return (
    keys.length === 1 &&
    keys[0] === 'token' &&
    'token' in auth &&
    typeof auth.token === 'string'
  );
};

/**
 * .what = checks if trail has valid shape
 * .why = trail must be object (not array) with optional exid string
 */
const isValidTrail = (trail: unknown): trail is { exid?: string } => {
  if (typeof trail !== 'object' || trail === null || Array.isArray(trail))
    return false;
  /**
   * .as = cast from unknown to Record after object checks pass
   * .removal = if typescript gains better type guard inference
   */
  const t = trail as Record<string, unknown>;
  return !('exid' in t) || typeof t.exid === 'string';
};

/**
 * .what = detects if payload is wrapped format { event, trail } or { event, trail, auth }
 * .why = wrapped format has exactly two keys: event and trail (valid shape), plus an `auth`
 *        key only where the caller signed
 */
export const getIsWrappedPayload = <TEvent = unknown>(
  payload: unknown,
): payload is WrappedPayload<TEvent> => {
  if (typeof payload !== 'object' || payload === null) return false;
  const keys = Object.keys(payload);
  const hasAuth = keys.includes('auth');
  if (keys.length !== (hasAuth ? 3 : 2)) return false;
  if (!keys.includes('event') || !keys.includes('trail')) return false;
  /**
   * .as = cast after a check that keys 'event' and 'trail' exist
   * .removal = if typescript infers key presence from includes() checks
   */
  const p = payload as { event: unknown; trail: unknown; auth?: unknown };
  if (hasAuth && !isValidAuth(p.auth)) return false;
  return isValidTrail(p.trail);
};
