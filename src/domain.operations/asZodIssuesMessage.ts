import type { ZodIssueSummary } from '@/src/domain.operations/getZodIssuesSummary';

/**
 * .what = renders a summary as the one-line `path: message` list an error carries in its title
 * .why = an error's `.message` is the only part a log line, a stack trace, or a caller's
 *        `console.error` shows without a decode of the metadata — so the PATHS have to be in it
 *        (rule.require.errors-name-the-fix: what went wrong, and where)
 *
 * .note = both borders render through this one operation (`ConstraintError` in,
 *         `MalfunctionError` out), since the render of a path list is one guarantee
 *         (rule.forbid.parallel-codepaths)
 */
export const asZodIssuesMessage = (input: {
  issues: ZodIssueSummary[];
}): string =>
  input.issues.map((issue) => `${issue.path}: ${issue.message}`).join('; ');
