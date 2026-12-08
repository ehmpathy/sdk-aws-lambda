import { getUnwrappedEventWithExid } from './getUnwrappedEventWithExid';

describe('getUnwrappedEventWithExid', () => {
  it('should extract exid and event from wrapped payload', () => {
    const result = getUnwrappedEventWithExid({
      payload: {
        event: { message: 'hello' },
        trail: { exid: 'exid:abc-123' },
      },
    });

    expect(result).toEqual({
      exidFromPayload: 'exid:abc-123',
      unwrappedEvent: { message: 'hello' },
      isContempCaller: true,
      authToken: null,
    });
  });

  it('should return null exid when wrapped payload has no exid', () => {
    const result = getUnwrappedEventWithExid({
      payload: {
        event: { message: 'hello' },
        trail: {},
      },
    });

    expect(result).toEqual({
      exidFromPayload: null,
      unwrappedEvent: { message: 'hello' },
      isContempCaller: true,
      authToken: null,
    });
  });

  it('should extract the auth token from a wrapped payload that carries one', () => {
    const result = getUnwrappedEventWithExid({
      payload: {
        event: { message: 'hello' },
        trail: { exid: 'exid:abc-123' },
        auth: { token: 'a.b.c' },
      },
    });

    expect(result).toEqual({
      exidFromPayload: 'exid:abc-123',
      unwrappedEvent: { message: 'hello' },
      isContempCaller: true,
      authToken: 'a.b.c',
    });
  });

  it('should return raw payload as event when not wrapped', () => {
    const result = getUnwrappedEventWithExid({
      payload: { message: 'hello' },
    });

    expect(result).toEqual({
      exidFromPayload: null,
      unwrappedEvent: { message: 'hello' },
      isContempCaller: false,
      authToken: null,
    });
  });

  it('should read a three-key frame whose auth is not a token as a flat body', () => {
    const payload: unknown = {
      event: { message: 'hello' },
      trail: {},
      auth: { token: 5 },
    };
    const result = getUnwrappedEventWithExid({ payload });

    expect(result.isContempCaller).toEqual(false);
    expect(result.authToken).toEqual(null);
    expect(result.unwrappedEvent).toEqual(payload);
  });

  it('should handle primitive payloads', () => {
    const result = getUnwrappedEventWithExid({
      payload: 'just a string',
    });

    expect(result).toEqual({
      exidFromPayload: null,
      unwrappedEvent: 'just a string',
      isContempCaller: false,
      authToken: null,
    });
  });
});
