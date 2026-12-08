import type { ZodSchema } from 'zod';

/**
 * .what = a key, as a value or as an async getter
 * .why = a deployed key lives in a secret manager the sdk cannot name, so the author
 *        supplies the read
 * .note = the sdk caches an endpoint's trust key once per container, and reads a caller's
 *         `privateKey` on each mint, so a caller caches its own secret read inside its getter
 */
export type LambdaAuthKey = string | (() => Promise<string>);

/**
 * .what = who signs, on the caller's side
 * .why = a token names its signer by `issuer` and `kid`, so an endpoint finds the matched
 *        public key in its trust list
 */
export interface LambdaAuthSigner {
  issuer: string;
  kid: string;
  /**
   * .what = the es256 private key, pem
   */
  privateKey: LambdaAuthKey;
}

/**
 * .what = who an endpoint trusts: one signer's public key
 * .why = a rotation or a second issuer each add one entry, matched by `(issuer, kid)`
 */
export interface LambdaAuthTrustEntry {
  issuer: string;
  kid: string;
  /**
   * .what = the es256 public key, pem
   */
  key: LambdaAuthKey;
}

/**
 * .what = the auth a caller passes in its context
 * .why = the sdk mints one short-lived token per invoke from it
 */
export interface LambdaAuthCaller {
  claims: object;
  signer: LambdaAuthSigner;
}

/**
 * .what = the auth an endpoint declares
 * .why = the sdk verifies the token before the handler runs, then hands the handler the claims
 */
export interface LambdaAuthEndpoint<TInput, TClaims> {
  trust: LambdaAuthTrustEntry[];
  claims: ZodSchema<TClaims>;
  /**
   * .what = true when the body agrees with the signed claims
   * .why = the body cannot outvote the signature. required, so an endpoint that has no
   *        caller field in its body states `() => true` on a line a reviewer can read
   */
  covers: (input: { payload: TInput; claims: TClaims }) => boolean;
}
