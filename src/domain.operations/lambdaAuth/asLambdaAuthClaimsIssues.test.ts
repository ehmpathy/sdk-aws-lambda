import { z } from 'zod';

import { asLambdaAuthClaimsIssues } from './asLambdaAuthClaimsIssues';

const schema = z.object({
  as: z.enum(['customer', 'provider']),
  org: z.object({ uuid: z.string() }).optional(),
});

describe('asLambdaAuthClaimsIssues', () => {
  test('a failed claim names its path rooted at claims, and its code', () => {
    const parsed = schema.safeParse({ as: 'admin' });
    if (parsed.success) throw new Error('expected the parse to fail');

    const output = asLambdaAuthClaimsIssues({ issues: parsed.error.issues });

    expect(output).toHaveLength(1);
    expect(output[0]?.path).toEqual('claims.as');
  });

  test('a nested failure joins its path with dots', () => {
    const parsed = schema.safeParse({ as: 'customer', org: { uuid: 7 } });
    if (parsed.success) throw new Error('expected the parse to fail');

    const output = asLambdaAuthClaimsIssues({ issues: parsed.error.issues });

    expect(Array.from(output, (issue) => issue.path)).toEqual([
      'claims.org.uuid',
    ]);
  });

  test('no issue carries the zod message, which can echo the claimed value', () => {
    const parsed = schema.safeParse({ as: 'a-value-the-caller-claimed' });
    if (parsed.success) throw new Error('expected the parse to fail');

    const output = asLambdaAuthClaimsIssues({ issues: parsed.error.issues });

    expect(JSON.stringify(output)).not.toContain('a-value-the-caller-claimed');
    expect(Object.keys(output[0] ?? {}).sort()).toEqual(['code', 'path']);
  });

  test('a root failure is rooted at claims alone', () => {
    const parsed = schema.safeParse('not an object');
    if (parsed.success) throw new Error('expected the parse to fail');

    const output = asLambdaAuthClaimsIssues({ issues: parsed.error.issues });

    expect(Array.from(output, (issue) => issue.path)).toEqual(['claims']);
  });
});
