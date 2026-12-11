import { asContextOfInvoke } from './asContextOfInvoke';

const LOG = { info: () => {} } as never;

describe('asContextOfInvoke', () => {
  test('carries the log alone where the endpoint declared no auth', () => {
    const context = asContextOfInvoke<Record<string, unknown>>({
      log: LOG,
      auth: undefined,
    });
    expect(Object.keys(context)).toEqual(['log']);
  });

  test('carries the log alone for a null auth', () => {
    const context = asContextOfInvoke<Record<string, unknown>>({
      log: LOG,
      auth: null,
    });
    expect('auth' in context).toEqual(false);
  });

  test('carries the verified auth beside the log', () => {
    const auth = { claims: { as: 'customer' } };
    const context = asContextOfInvoke<Record<string, unknown>>({
      log: LOG,
      auth,
    });
    expect(context.auth).toBe(auth);
    expect(context.log).toBe(LOG);
  });
});
