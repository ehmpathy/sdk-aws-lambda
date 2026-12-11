# F16 — `getLambdaAuthClaimsVerified` takes one input object

## .the fork
- (a) one `input` object: `{ token, auth, trustReader, functionName, isContempCaller, now }`
- (b) split into `(input, context)`, with `trustReader`, `functionName`, `isContempCaller` in `context`

## .the read that raised it
- `r5 nitpick.1` (arch-smell-scopeleaks): a dependency and ambient values sit on `input`

## .taken — (a)
- its one caller is `genLambdaAuthVerifyMiddleware`, which has every value at one site
- `trustReader` is built per endpoint and read per call; it is a value the caller picks, as `now` is
- `functionName` and `isContempCaller` change per call, so they are input as a token is
- a context split gains no second caller and no test seam the input does not already give

## .rework — clean
- a rename of one parameter object into two; one caller, one test file

## .confidence — 70%
- low part: `rule.require.input-context-pattern` reads trustReader as a dependency

## .where
- `lambdaAuth/getLambdaAuthClaimsVerified.ts`

## .verdict
- open
