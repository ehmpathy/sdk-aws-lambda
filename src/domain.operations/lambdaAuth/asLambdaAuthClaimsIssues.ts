import type { ZodIssue } from 'zod';

import { getZodIssuesSummary } from '@/src/domain.operations/getZodIssuesSummary';

/**
 * .what = the issues a `claims` refusal carries: the path and the code of each, rooted at `claims`
 * .why = a refusal rides the wire, so it names where a claim failed and never the value it carried.
 *        a zod message can echo the claimed value, so the message is dropped here, in one place,
 *        where a later edit cannot add it back unseen
 */
export const asLambdaAuthClaimsIssues = (input: {
  issues: ZodIssue[];
}): Array<{ path: string; code: string }> =>
  Array.from(
    getZodIssuesSummary({
      issues: Array.from(input.issues, (issue) => ({
        ...issue,
        path: ['claims', ...issue.path],
      })),
    }),
    (issue) => ({ path: issue.path, code: issue.code }),
  );
