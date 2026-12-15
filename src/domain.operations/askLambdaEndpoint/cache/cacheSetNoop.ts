/**
 * .what = the one no-op `set`, shared by every read-only cache this sdk builds
 * .why = the mark of a read-only cache is the identity of its `set`, so there must be exactly one
 *
 * .note = async, so it satisfies both the sync and the async `SimpleCache` `set` signature
 *         (a function that returns a promise is assignable to one declared to return void)
 */
export const cacheSetNoop = async (): Promise<void> => {};
