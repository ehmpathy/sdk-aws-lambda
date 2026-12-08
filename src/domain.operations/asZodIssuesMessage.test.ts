import { asZodIssuesMessage } from './asZodIssuesMessage';

const TEST_CASES = [
  {
    description: 'renders one issue as path and message',
    given: {
      issues: [
        { path: 'which.job', message: 'Required', code: 'invalid_type' },
      ],
    },
    expect: { output: 'which.job: Required' },
  },
  {
    description: 'joins many issues on a semicolon, in order',
    given: {
      issues: [
        { path: 'a', message: 'Required', code: 'invalid_type' },
        { path: 'b.c', message: 'Too short', code: 'too_small' },
      ],
    },
    expect: { output: 'a: Required; b.c: Too short' },
  },
  {
    description: 'renders no issues as an empty line',
    given: { issues: [] },
    expect: { output: '' },
  },
];

describe('asZodIssuesMessage', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asZodIssuesMessage(thisCase.given);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
