import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { admin, asUser, closeDb, countRows, createPack, RAISED, resetData, setRsvp } from './helpers';
import { createEvent, createRaw, eventFormOf, eventInput, updateEvent } from './events-helpers';

const raised = (message: string) => ({ code: RAISED, message });

beforeEach(resetData);
afterAll(closeDb);

describe('race tiers (20261207000100_race_tiers.sql)', () => {
  it('stores the tier of a new race', async () => {
    const { communityId, organizerId } = await createPack();
    for (const tier of ['A', 'B', 'C'] as const) {
      const race = await createEvent(organizerId, communityId, 'race', { race_tier: tier });
      expect(race.race_tier).toBe(tier);
      expect(race.status).toBe('confirmed');
    }
  });

  it('refuses a race without a valid tier', async () => {
    const { communityId, organizerId } = await createPack();
    const input = eventInput('race');
    delete input.race_tier;
    await expect(createRaw(organizerId, communityId, input)).rejects.toMatchObject(
      raised('validation_failed:race_tier'),
    );
    for (const bad of [null, 'D', 'a', 1, ['A'], '']) {
      await expect(
        createRaw(organizerId, communityId, { ...input, race_tier: bad }),
      ).rejects.toMatchObject(raised('validation_failed:race_tier'));
    }
    expect(await countRows('training_sessions')).toBe(0);
    expect(await countRows('notifications')).toBe(0);
  });

  it('refuses a tier on any other kind, accepts an explicit null', async () => {
    const { communityId, organizerId } = await createPack();
    for (const kind of ['training', 'sports_event', 'social'] as const) {
      await expect(
        createEvent(organizerId, communityId, kind, { race_tier: 'A' }),
      ).rejects.toMatchObject(raised('validation_failed:race_tier'));
      const ok = await createEvent(organizerId, communityId, kind, { race_tier: null });
      expect(ok.race_tier).toBeNull();
    }
  });

  it('keeps authorization before tier validation', async () => {
    const { communityId, memberIds } = await createPack(1);
    await expect(
      createRaw(memberIds[0], communityId, { ...eventInput('race'), race_tier: 'Z' }),
    ).rejects.toMatchObject(raised('forbidden'));
  });

  it('updates the tier, keeps it when the key is absent, never clears it', async () => {
    const { communityId, organizerId } = await createPack();
    const race = await createEvent(organizerId, communityId, 'race', { race_tier: 'C' });
    const changed = await updateEvent(organizerId, race.id, eventFormOf(race, { race_tier: 'A' }));
    expect(changed.race_tier).toBe('A');

    const form = eventFormOf(changed, { title: 'Renamed' });
    delete form.race_tier;
    const kept = await updateEvent(organizerId, race.id, form);
    expect(kept).toMatchObject({ title: 'Renamed', race_tier: 'A' });

    await expect(
      updateEvent(organizerId, race.id, eventFormOf(kept, { race_tier: null })),
    ).rejects.toMatchObject(raised('validation_failed:race_tier'));
    await expect(
      updateEvent(organizerId, race.id, eventFormOf(kept, { race_tier: 'X' })),
    ).rejects.toMatchObject(raised('validation_failed:race_tier'));
    // A refused update writes nothing (the core's changes roll back too).
    await expect(
      updateEvent(organizerId, race.id, eventFormOf(kept, { title: 'Lost', race_tier: null })),
    ).rejects.toMatchObject(raised('validation_failed:race_tier'));
    const { rows } = await admin.query('select title, race_tier::text from public.training_sessions where id = $1', [race.id]);
    expect(rows).toEqual([{ title: 'Renamed', race_tier: 'A' }]);
  });

  it('a tier-only change sends no "updated" notification', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const race = await createEvent(organizerId, communityId, 'race', { race_tier: 'B' });
    await setRsvp(memberIds[0], race.id, 'going');
    const before = await countRows('notifications', "kind = 'training_updated'");
    await updateEvent(organizerId, race.id, eventFormOf(race, { race_tier: 'A' }));
    expect(await countRows('notifications', "kind = 'training_updated'")).toBe(before);
  });

  it('a race created before tiers can still be edited by an older app (no key)', async () => {
    const { communityId, organizerId } = await createPack();
    const race = await createEvent(organizerId, communityId, 'race', { race_tier: 'B' });
    await admin.query('update public.training_sessions set race_tier = null where id = $1', [race.id]);
    const form = eventFormOf({ ...race, race_tier: null }, { title: 'Old race' });
    delete form.race_tier;
    const kept = await updateEvent(organizerId, race.id, form);
    expect(kept).toMatchObject({ title: 'Old race', race_tier: null });
    const tiered = await updateEvent(organizerId, race.id, eventFormOf(kept, { race_tier: 'C' }));
    expect(tiered.race_tier).toBe('C');
  });

  it('refuses a tier on a training update', async () => {
    const { communityId, organizerId } = await createPack();
    const training = await createEvent(organizerId, communityId, 'training');
    await expect(
      updateEvent(organizerId, training.id, eventFormOf(training, { race_tier: 'A' })),
    ).rejects.toMatchObject(raised('validation_failed:race_tier'));
  });

  it('the table refuses a tier on a non-race row', async () => {
    const { communityId, organizerId } = await createPack();
    const training = await createEvent(organizerId, communityId, 'training');
    await expect(
      admin.query("update public.training_sessions set race_tier = 'A' where id = $1", [training.id]),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('members read the tier through the select policy; the cores are not callable', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const race = await createEvent(organizerId, communityId, 'race', { race_tier: 'A' });
    const rows = await asUser(memberIds[0], async (db) => {
      const r = await db.query(
        "select id, race_tier::text from public.training_sessions where event_kind = 'race'",
      );
      return r.rows;
    });
    expect(rows).toEqual([{ id: race.id, race_tier: 'A' }]);
    await expect(
      asUser(organizerId, (db) =>
        db.query('select * from private.create_event_core($1, $2)', [communityId, JSON.stringify(eventInput('race'))]),
      ),
    ).rejects.toMatchObject({ code: expect.stringMatching(/42501|3F000|42883/) });
  });
});
