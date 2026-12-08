import { isAskEventEnvelope } from './isAskEventEnvelope';

const TEST_CASES = [
  {
    description: 'the written envelope is an envelope',
    given: { event: { payload: { job: 'j1' }, _: { raw: {} } } },
    expect: { output: true },
  },
  {
    description: 'a raw body with a payload key and no slot is not an envelope',
    given: { event: { payload: { job: 'j1' } } },
    expect: { output: false },
  },
  {
    description: 'a raw body is not an envelope',
    given: { event: { which: { job: { uuid: 'job-1' } } } },
    expect: { output: false },
  },
  {
    description: 'a null event is not an envelope',
    given: { event: null },
    expect: { output: false },
  },
  {
    description: 'a string event is not an envelope',
    given: { event: 'payload' },
    expect: { output: false },
  },
];

describe('isAskEventEnvelope', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = isAskEventEnvelope(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
