import { ConstraintError } from 'helpful-errors';

/**
 * .what = why an endpoint refused an auth token
 * .why = one reason per failed check, so an on-call engineer reads which side to fix
 *        from `details.reason` alone
 */
export type LambdaAuthRefusedReason =
  | 'absent'
  | 'malformed'
  | 'forged'
  | 'expired'
  | 'early'
  | 'audience'
  | 'claims'
  | 'contradicted';

/**
 * .what = an endpoint that declares `auth` refused a request's auth token
 * .why = the caller built the token, so the fault is the caller's: a `ConstraintError`,
 *        which the endpoint answers as a response body and never as a failed invocation
 *
 * .note = the metadata rides the wire as `details`, so it never carries the token or a
 *         value from the claims. it names the reason, the issuer, and a hint for the fix
 */
export class LambdaAuthRefusedError extends ConstraintError {
  public readonly reason: LambdaAuthRefusedReason;

  constructor(input: {
    reason: LambdaAuthRefusedReason;
    hint: string;
    metadata?: Record<string, unknown>;
  }) {
    super(`auth refused: ${input.reason}`, {
      reason: input.reason,
      hint: input.hint,
      ...input.metadata,
    });
    this.reason = input.reason;

    // name the class, as aws labels an escaped throw by `.name`; helpful-errors sets no name
    this.name = 'LambdaAuthRefusedError';
  }
}
