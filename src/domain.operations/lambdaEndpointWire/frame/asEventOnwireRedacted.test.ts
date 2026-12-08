import { asEventOnwireRedacted } from './asEventOnwireRedacted';

const TEST_CASES = [
  {
    description: 'cuts the auth token from a signed frame',
    given: {
      onwire: {
        event: { job: 'j1' },
        trail: { exid: 'exid:abc' },
        auth: { token: 'a.b.c' },
      },
    },
    expect: { output: { event: { job: 'j1' }, trail: { exid: 'exid:abc' } } },
  },
  {
    description: 'leaves an unsigned frame whole',
    given: { onwire: { event: { job: 'j1' }, trail: { exid: 'exid:abc' } } },
    expect: { output: { event: { job: 'j1' }, trail: { exid: 'exid:abc' } } },
  },
  {
    description: 'leaves a flat body that has an auth key of its own whole',
    given: { onwire: { job: 'j1', auth: { token: 'caller data' } } },
    expect: { output: { job: 'j1', auth: { token: 'caller data' } } },
  },
  {
    description: 'leaves a non-object event whole',
    given: { onwire: 'text' },
    expect: { output: 'text' },
  },
];

describe('asEventOnwireRedacted', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asEventOnwireRedacted(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
