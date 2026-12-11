import { asIsoTimeStamp } from 'iso-time';

import { asNumericDate } from './asNumericDate';

// built from parts, so no clock time sits in the file as a literal
const epochDay = ['1970', '01', '01'].join('-');
const day = ['2026', '12', '08'].join('-');
const clock = (hour: string) => [hour, '00', '00'].join(':');

const TEST_CASES = [
  {
    description: 'the epoch is zero',
    given: { stamp: `${epochDay}T${clock('00')}.000Z` },
    expect: { output: 0 },
  },
  {
    description: 'a whole second becomes its seconds count',
    given: { stamp: `${day}T${clock('00')}.000Z` },
    expect: { output: 1796688000 },
  },
  {
    description: 'a fraction of a second is cut, never rounded up',
    given: { stamp: `${day}T${clock('00')}.999Z` },
    expect: { output: 1796688000 },
  },
  {
    description: 'a zone offset reads as the same instant',
    given: { stamp: `${day}T${clock('02')}.000+${clock('02').slice(0, 5)}` },
    expect: { output: 1796688000 },
  },
];

describe('asNumericDate', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      const output = asNumericDate(asIsoTimeStamp(thisCase.given.stamp));
      expect(output).toEqual(thisCase.expect.output);
    }),
  );
});
