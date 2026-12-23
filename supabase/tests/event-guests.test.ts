/**
 * +1 guests and the organizers' going list (20261209000100_event_guests.sql).
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { deleteMyAccount, removeMember } from './account-deletion-helpers';
import { createEvent, updateEvent, eventFormOf } from './events-helpers';
import {
  admin,
  asAnon,
  asUser,
  closeDb,
  countRows,
  createPack,
  createTraining,
  getSession,
  INSUFFICIENT_PRIVILEGE,
  makeDue,
  RAISED,
  resetData,
  rpc,
  setRsvp,
} from './helpers';

const raised = (message: string) => ({ code: RAISED, message });

type GuestResult = { guest_name: string | null; going_count: number; guest_count: number; max_participants: number | null };
type GoingList = {
  session_id: string;
  going_count: number;
  guest_count: number;
  max_participants: number | null;
  entries: { user_id: string; display_name: string; guest_name: string | null }[];
};

function setGuest(userId: string, sessionId: string, name: string | null): Promise<GuestResult> {
  return asUser(userId, (db) => rpc<GuestResult>(db, 'set_event_guest', [sessionId, name]));
}

function goingList(userId: string, sessionId: string): Promise<GoingList> {
  return asUser(userId, (db) => rpc<GoingList>(db, 'get_going_list', [sessionId]));
}

async function guestCountStored(sessionId: string): Promise<number> {
  return (await getSession(sessionId) as unknown as { guest_count: number }).guest_count;
}

beforeEach(resetData);
afterAll(closeDb);

describe('set_event_guest', () => {
  it('adds, renames and removes my +1, keeping guest_count', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const [ana] = memberIds;
    const event = await createEvent(organizerId, communityId, 'social');
    await setRsvp(ana, event.id, 'going');

    const added = await setGuest(ana, event.id, '  Ion   Ionescu ');
    expect(added).toMatchObject({ guest_name: 'Ion Ionescu', going_count: 1, guest_count: 1 });
    expect(await guestCountStored(event.id)).toBe(1);

    const renamed = await setGuest(ana, event.id, 'Ioana');
    expect(renamed).toMatchObject({ guest_name: 'Ioana', guest_count: 1 });
    expect(await countRows('event_guests')).toBe(1);

    const removed = await setGuest(ana, event.id, '   ');
    expect(removed).toMatchObject({ guest_name: null, guest_count: 0 });
    expect(await countRows('event_guests')).toBe(0);
    // Removing again is a no-op.
    expect(await setGuest(ana, event.id, null)).toMatchObject({ guest_name: null, guest_count: 0 });
  });

  it('needs the caller to be going', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const event = await createEvent(organizerId, communityId, 'social');
    await expect(setGuest(memberIds[0], event.id, 'Ion')).rejects.toMatchObject(raised('not_going'));
    await setRsvp(memberIds[0], event.id, 'not_going');
    await expect(setGuest(memberIds[0], event.id, 'Ion')).rejects.toMatchObject(raised('not_going'));
    expect(await countRows('event_guests')).toBe(0);
  });

  it('validates the name', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const event = await createEvent(organizerId, communityId, 'social');
    await setRsvp(memberIds[0], event.id, 'going');
    await expect(setGuest(memberIds[0], event.id, 'x'.repeat(61))).rejects.toMatchObject(
      raised('validation_failed:guest_name'),
    );
    // Invisible-only text is not a name.
    await expect(setGuest(memberIds[0], event.id, '\u200b\u200b')).rejects.toMatchObject(
      raised('validation_failed:guest_name'),
    );
    expect((await setGuest(memberIds[0], event.id, 'x'.repeat(60))).guest_name).toHaveLength(60);
  });

  it('refuses outsiders, removed members, closed events and unknown ids', async () => {
    const { communityId, organizerId, memberIds } = await createPack(2);
    const other = await createPack(1);
    const event = await createEvent(organizerId, communityId, 'social');
    await setRsvp(memberIds[0], event.id, 'going');

    await expect(setGuest(other.memberIds[0], event.id, 'Ion')).rejects.toMatchObject(raised('not_a_member'));
    await expect(setGuest(memberIds[0], '00000000-0000-4000-8000-000000000999', 'Ion')).rejects.toMatchObject(
      raised('not_found'),
    );
    await expect(
      asAnon((db) => rpc(db, 'set_event_guest', [event.id, 'Ion'])),
    ).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });

    await makeDue(event.id);
    await expect(setGuest(memberIds[0], event.id, 'Ion')).rejects.toMatchObject(raised('rsvp_closed'));
  });

  it('counts a +1 as a place: full events refuse it, and going refuses when guests fill it', async () => {
    const { communityId, organizerId, memberIds } = await createPack(3);
    const [a, b, c] = memberIds;
    const event = await createEvent(organizerId, communityId, 'sports_event', { max_participants: 3 });
    await setRsvp(a, event.id, 'going');
    await setGuest(a, event.id, 'Guest of A');
    await setRsvp(b, event.id, 'going');
    // 3 places taken: no +1 for b, and c cannot go.
    await expect(setGuest(b, event.id, 'Guest of B')).rejects.toMatchObject(raised('session_full'));
    await expect(setRsvp(c, event.id, 'going')).rejects.toMatchObject(raised('session_full'));
    // A renamed +1 does not need a new place.
    expect((await setGuest(a, event.id, 'Renamed')).guest_count).toBe(1);

    // a's guest leaves: a place frees up.
    await setGuest(a, event.id, null);
    expect((await setRsvp(c, event.id, 'going')).going_count).toBe(3);
  });

  it('removes the +1 when the member stops going, leaves or deletes the account', async () => {
    const { communityId, organizerId, memberIds } = await createPack(3);
    const [a, b, c] = memberIds;
    const event = await createEvent(organizerId, communityId, 'social');
    for (const id of [a, b, c]) {
      await setRsvp(id, event.id, 'going');
      await setGuest(id, event.id, `Guest ${id.slice(0, 4)}`);
    }
    expect(await guestCountStored(event.id)).toBe(3);

    const result = await setRsvp(a, event.id, 'not_going');
    expect(result).toMatchObject({ going_count: 2, guest_count: 2 });

    await removeMember(organizerId, communityId, b);
    expect(await guestCountStored(event.id)).toBe(1);

    await deleteMyAccount(c);
    const session = await getSession(event.id);
    expect(session.going_count).toBe(0);
    expect(await guestCountStored(event.id)).toBe(0);
    expect(await countRows('event_guests')).toBe(0);
  });

  it('keeps the table consistent: one guest per member and event, places never over the maximum', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const event = await createEvent(organizerId, communityId, 'social', { max_participants: 2 });
    await setRsvp(memberIds[0], event.id, 'going');
    await setGuest(memberIds[0], event.id, 'One');
    await expect(
      admin.query(
        'insert into public.event_guests (session_id, community_id, host_user_id, name) values ($1, $2, $3, $4)',
        [event.id, communityId, memberIds[0], 'Two'],
      ),
    ).rejects.toMatchObject({ code: '23505' });
    await expect(
      admin.query('update public.training_sessions set guest_count = 2 where id = $1', [event.id]),
    ).rejects.toMatchObject({ code: '23514' });
  });
});

describe('update_training and places', () => {
  it('refuses a maximum below members plus guests with validation_failed', async () => {
    const { communityId, organizerId, memberIds } = await createPack(2);
    const event = await createEvent(organizerId, communityId, 'sports_event', { max_participants: 10 });
    for (const id of memberIds) {
      await setRsvp(id, event.id, 'going');
      await setGuest(id, event.id, 'Guest');
    }
    await expect(
      updateEvent(organizerId, event.id, eventFormOf(event, { max_participants: 3 })),
    ).rejects.toMatchObject(raised('validation_failed:max_participants'));
    const ok = await updateEvent(organizerId, event.id, eventFormOf(event, { max_participants: 4 }));
    expect(ok.max_participants).toBe(4);
  });

  it('still counts only members for a training minimum', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const training = await createTraining(organizerId, communityId, { min_participants: 2 });
    await setRsvp(memberIds[0], training.id, 'going');
    await setGuest(memberIds[0], training.id, 'Guest');
    const session = await getSession(training.id);
    expect(session.going_count).toBe(1);
  });
});

describe('get_going_list', () => {
  it('lists the members going now with their guests, organizers only', async () => {
    const { communityId, organizerId, memberIds } = await createPack(3);
    const [a, b, c] = memberIds;
    const event = await createEvent(organizerId, communityId, 'race', { max_participants: 20 });
    await setRsvp(a, event.id, 'going');
    await setGuest(a, event.id, 'Ion');
    await setRsvp(b, event.id, 'going');
    await setRsvp(c, event.id, 'not_going');

    const list = await goingList(organizerId, event.id);
    expect(list).toMatchObject({ session_id: event.id, going_count: 2, guest_count: 1, max_participants: 20 });
    expect(list.entries).toEqual([
      { user_id: a, display_name: 'Member 1', guest_name: 'Ion' },
      { user_id: b, display_name: 'Member 2', guest_name: null },
    ]);

    // A member changing their answer changes the list.
    await setRsvp(a, event.id, 'not_going');
    expect((await goingList(organizerId, event.id)).entries.map((e) => e.user_id)).toEqual([b]);

    await expect(goingList(b, event.id)).rejects.toMatchObject(raised('forbidden'));
    const other = await createPack();
    await expect(goingList(other.organizerId, event.id)).rejects.toMatchObject(raised('forbidden'));
    await expect(
      goingList(organizerId, '00000000-0000-4000-8000-000000000999'),
    ).rejects.toMatchObject(raised('forbidden'));
  });
});

describe('event_guests visibility', () => {
  it('shows a guest to its member and the organizers only, and nobody writes directly', async () => {
    const { communityId, organizerId, memberIds } = await createPack(2);
    const [a, b] = memberIds;
    const event = await createEvent(organizerId, communityId, 'social');
    await setRsvp(a, event.id, 'going');
    await setGuest(a, event.id, 'Ion');

    const read = (userId: string) =>
      asUser(userId, async (db) => (await db.query('select name from public.event_guests')).rows);
    expect(await read(a)).toEqual([{ name: 'Ion' }]);
    expect(await read(organizerId)).toEqual([{ name: 'Ion' }]);
    expect(await read(b)).toEqual([]);

    await expect(
      asUser(a, (db) =>
        db.query('update public.event_guests set name = $1 where session_id = $2', ['X', event.id]),
      ),
    ).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
    await expect(
      asUser(a, (db) => db.query('delete from public.event_guests where session_id = $1', [event.id])),
    ).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
  });
});

describe('export_my_data', () => {
  it('includes the guests I added, nobody else\'s', async () => {
    const { communityId, organizerId, memberIds } = await createPack(2);
    const [a, b] = memberIds;
    const event = await createEvent(organizerId, communityId, 'social', { title: 'Pizza night' });
    await setRsvp(a, event.id, 'going');
    await setGuest(a, event.id, 'Ion');
    await setRsvp(b, event.id, 'going');
    await setGuest(b, event.id, 'Maria');

    const data = await asUser(a, (db) =>
      rpc<{ extensions: { event_guests: Record<string, unknown>[] }; truncated: Record<string, boolean> }>(
        db,
        'export_my_data',
      ),
    );
    expect(data.extensions.event_guests).toEqual([
      expect.objectContaining({ session_id: event.id, event_title: 'Pizza night', guest_name: 'Ion' }),
    ]);
    expect(data.truncated.event_guests).toBe(false);
    expect((data as unknown as { README: string }).README).toContain('extensions.event_guests');
    // The old body is not callable from the API.
    await expect(
      asUser(a, (db) => db.query('select private.export_my_data_core()')),
    ).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
  });
});
