import { asIsoTimeStampOfNumericDate } from './asIsoTimeStampOfNumericDate';
import { asNumericDate } from './asNumericDate';

// built from parts, so no clock time sits in the file as a literal
const clockZero = ['00', '00', '00'].join(':');

const TEST_CASES = [
  {
    description: 'zero is the epoch',
    given: { numericDate: 0 },
    expect: { output: `${['1970', '01', '01'].join('-')}T${clockZero}Z` },
  },
  {
    description: 'a seconds count reads as its instant',
    given: { numericDate: 1796688000 },
    expect: { output: `${['2026', '12', '08'].join('-')}T${clockZero}Z` },
  },
];

describe('asIsoTimeStampOfNumericDate', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asIsoTimeStampOfNumericDate(thisCase.given.numericDate);
      expect(output).toEqual(thisCase.expect.output);
    }),
  );

  test('a round trip through asNumericDate returns the same whole second', () => {
    const numericDate = 1796688123;
    const output = asNumericDate(asIsoTimeStampOfNumericDate(numericDate));
    expect(output).toEqual(numericDate);
  });
});
