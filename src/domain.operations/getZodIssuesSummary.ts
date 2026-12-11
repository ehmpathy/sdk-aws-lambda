import type { ZodIssue } from 'zod';

export interface ZodIssueSummary {
  path: string;
  message: string;
  code: string;
}

/**
 * .what = the token a ROOT-level issue occupies the `path` slot with
 * .why = zod reports a root-level fault as an EMPTY path array, and the plain join of one is
 *        `''` — which renders as a bare `: ` at the one site that prints a path beside a
 *        message, and as `"path": ""` in the metadata `helpful-errors` serializes into that
 *        same string. both read as an ABSENT location rather than as the root, and the two
 *        shapes a caller most often hits at the body border — a raw string and a null — are
 *        BOTH root-level, so this is the common surface rather than an edge of it
 */
const PATH_ROOT = '(root)';

/**
 * .what = transforms zod issues array into friendly summary format
 * .why = standard zod error format across validation boundaries
 *
 * .note = this is the ONE place a zod path becomes a string, so the root token lands once and
 *         reaches every surface: the input border's message (`getValidationError`), and the
 *         metadata of BOTH borders (`getValidatedInput` + `getValidatedOutput`). a repair at
 *         the render site instead would have left the output border and the metadata unfixed
 */
export const getZodIssuesSummary = (input: {
  issues: ZodIssue[];
}): ZodIssueSummary[] => {
  return input.issues.map((issue) => ({
    path: issue.path.length ? issue.path.join('.') : PATH_ROOT,
    message: issue.message,
    code: issue.code,
  }));
};
