import type { ContextLogTrail } from 'sdk-logs';

/**
 * .what = builds the context a handler's `invoke` receives, from the log and the verified auth
 * .why = `auth` exists only where the endpoint declared it, so the key is present or absent as a
 *        whole; one transformer keeps that rule, and its one cast, out of the orchestrator
 *
 * .as = the verify middleware wrote `auth.claims`, parsed by the endpoint's claims schema, so they
 *       are the declared claims whenever the endpoint declares any; middy types the context as
 *       aws's own, so the caller names the invoke context it expects as `TContext`
 * .removal = removable when middy's `Request` carries a context type a middleware can extend
 */
export const asContextOfInvoke = <TContext>(input: {
  log: ContextLogTrail['log'];
  auth: object | null | undefined;
}): TContext =>
  ({
    log: input.log,
    ...(input.auth ? { auth: input.auth } : {}),
  }) as TContext;
