import { given, then, when } from 'test-fns';

import { getLambdaPayload } from '@/src/domain.operations/askLambdaEndpoint/serde/getLambdaPayload';
import { asFramedPayload } from '@/src/domain.operations/runLambdaEndpoint/serde/asFramedPayload';

/**
 * .what = clamps the invariant that the TWO contemp-frame emitters agree on the
 *         shape they emit, for the same input.
 * .why = 🔴 both emitters build the `{ event, trail }` frame through one
 *        builder, `asContempFrame` — `getLambdaPayload` over the wire,
 *        `asFramedPayload` in-process. this test guards that shared source: a
 *        future emitter that builds its own frame, or a wrapper that drops a
 *        field, goes RED here.
 *
 * .note = the two contracts differ on the exid and the dialect — `getLambdaPayload`
 *   requires an exid, `asFramedPayload` allows it absent and also frames the
 *   ancient dialect. this test asserts agreement on the input where BOTH are
 *   defined: a frame that carries an exid, which is what a real contemp caller sends.
 */
describe('contemp frame emitters agree', () => {
  given('an event and a trail that carries an exid', () => {
    const event = { surferId: 'srf_abc', spot: 'pipeline' };
    const trail = { exid: 'exid:00000000-0000-4000-8000-000000000000' };

    when('each contemp emitter frames it', () => {
      const fromWire = getLambdaPayload({ event, trail });
      const fromInProcess = asFramedPayload({
        event,
        trail,
        dialect: 'contemp',
      });

      then('they emit the identical frame shape', () => {
        expect(fromInProcess).toEqual(fromWire);
      });

      then('the frame is exactly { event, trail: { exid } }', () => {
        // 🔴 the clamp's teeth: both must carry the event and an exid-only trail,
        //    with no extra key on either. a new field added to one emitter and
        //    not the other reddens the toEqual above; a new field added to the
        //    EXPECTED shape here without both emitters carrying it reddens this.
        expect(fromWire).toEqual({ event, trail: { exid: trail.exid } });
        expect(fromInProcess).toEqual({ event, trail: { exid: trail.exid } });
      });
    });

    when('each contemp emitter frames it with a token', () => {
      const auth = { token: 'a.b.c' };
      const fromWire = getLambdaPayload({ event, trail, auth });
      const fromInProcess = asFramedPayload({
        event,
        trail,
        dialect: 'contemp',
        auth,
      });

      then(
        'they emit the identical frame, with the token beside the trail',
        () => {
          expect(fromInProcess).toEqual(fromWire);
          expect(fromWire).toEqual({
            event,
            trail: { exid: trail.exid },
            auth: { token: 'a.b.c' },
          });
        },
      );
    });

    when('each contemp emitter frames it with no token', () => {
      then('neither places an auth key, so the frame stays two keys', () => {
        const fromWire = getLambdaPayload({ event, trail, auth: null });
        const fromInProcess = asFramedPayload({
          event,
          trail,
          dialect: 'contemp',
          auth: null,
        });
        expect(Object.keys(fromWire as object)).toEqual(['event', 'trail']);
        expect(Object.keys(fromInProcess as object)).toEqual([
          'event',
          'trail',
        ]);
      });
    });
  });
});
