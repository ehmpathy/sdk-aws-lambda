# local patch: @middy/http-response-serializer@4.7.0

- who: Seaturtle of'Ehmpathy <259600029+ehm-seaturtle@users.noreply.github.com>
- when: 2026-12-02
- why: exports.require.types points at an ESM-read index.d.ts in a type:module package, so tsc under module node16 rejects every require of middy (TS1479); a .d.cts copy states the true CJS entry
- upstream: none — its repo is not in one of our orgs; we tag only our own
- patch: patches/@middy__http-response-serializer@4.7.0.patch

retire this patch once the upstream fix ships: first drop its patchedDependencies
entry and delete both this note and the patch, then upgrade past it. a patch that
no longer fits the new version aborts the install, so the drop must come first.
