import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = the jwt NumericDate of a stamp: whole seconds since the epoch (rfc 7519)
 * .why = the jwt wire format needs a number for `iat`, `nbf`, and `exp`. this is the one boundary
 *        where a number stands in for a time, so every other line of the auth module reads and
 *        does arithmetic on `IsoTimeStamp` and `IsoDuration` (`rule.forbid.any-time`)
 */
export const asNumericDate = (stamp: IsoTimeStamp): number =>
  Math.floor(new Date(stamp).getTime() / 1000);
