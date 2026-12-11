import {
  getIsWrappedPayload,
  type WrappedPayload,
} from '@/src/domain.operations/lambdaEndpointWire/frame/getIsWrappedPayload';

import type { TrailRead } from './TrailRead';

/**
 * .what = extracts exid and unwrapped event from payload, detects caller version
 * .why = handlers accept wrapped (with trail) or raw (without trail) payloads
 *        isContempCaller enables version-appropriate error responses
 */
export const getUnwrappedEventWithExid = <TEvent>(input: {
  payload: TEvent | WrappedPayload<TEvent>;
}): TrailRead<TEvent> => {
  if (getIsWrappedPayload(input.payload)) {
    return {
      exidFromPayload: input.payload.trail?.exid ?? null,
      unwrappedEvent: input.payload.event,
      isContempCaller: true,
      authToken: input.payload.auth?.token ?? null,
    };
  }
  return {
    exidFromPayload: null,
    unwrappedEvent: input.payload,
    isContempCaller: false,
    authToken: null,
  };
};
