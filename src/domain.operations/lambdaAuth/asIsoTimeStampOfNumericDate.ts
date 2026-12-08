import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

/**
 * .what = the stamp of a jwt NumericDate
 * .why = the other direction of the same boundary as `asNumericDate`: a claim read off the wire
 *        becomes a stamp before it reaches a refusal's metadata
 */
export const asIsoTimeStampOfNumericDate = (
  numericDate: number,
): IsoTimeStamp => asIsoTimeStamp(new Date(numericDate * 1000));
