import { randomUUID } from 'node:crypto';

import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { admin, asAnon, asUser, closeDb, createPack, RAISED, resetData, rpc } from './helpers';

const raised = (message: string) => ({ code: RAISED, message });

type AppearanceResult = {
  community: { id: string; accent: string | null; logo_path: string | null; name: string; updated_at: string };
  previous_logo_path: string | null;
};

beforeEach(async () => {
  await resetData();
  await admin.query("delete from storage.objects where bucket_id = 'community-logos'");
});
afterAll(closeDb);

function logoName(communityId: string, ext = 'png'): string {
  return `${communityId}/${randomUUID()}.${ext}`;
}

/** Stands in for an upload through the Storage API (an insert as the caller's role, under RLS). */
function upload(userId: string, name: string) {
  return asUser(userId, (db) =>
    db.query("insert into storage.objects (bucket_id, name, owner) values ('community-logos', $1, $2)", [name, userId]),
  );
}

function setAppearance(userId: string, communityId: string, input: unknown) {
  return asUser(userId, (db) =>
    rpc<AppearanceResult>(db, 'set_community_appearance', [communityId, JSON.stringify(input)]),
  );
}

function visibleLogos(userId: string) {
  return asUser(userId, async (db) => {
    const r = await db.query("select name from storage.objects where bucket_id = 'community-logos' order by name");
    return r.rows.map((row: { name: string }) => row.name);
  });
}

describe('community appearance (20261208000100_community_appearance.sql)', () => {
  it('creates a private bucket for logos with a size and type limit', async () => {
    const { rows } = await admin.query(
      "select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'community-logos'",
    );
    expect(rows).toEqual([
      { public: false, file_size_limit: '1048576', allowed_mime_types: ['image/png', 'image/jpeg', 'image/webp'] },
    ]);
  });

  it('organizers set the accent and the logo; members read both', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const name = logoName(communityId);
    await upload(organizerId, name);
    const result = await setAppearance(organizerId, communityId, { accent: 'purple', logo_path: name });
    expect(result.community).toMatchObject({ id: communityId, accent: 'purple', logo_path: name });
    expect(result.previous_logo_path).toBeNull();

    const seen = await asUser(memberIds[0], async (db) => {
      const r = await db.query('select accent, logo_path from public.communities where id = $1', [communityId]);
      return r.rows;
    });
    expect(seen).toEqual([{ accent: 'purple', logo_path: name }]);
    expect(await visibleLogos(memberIds[0])).toEqual([name]);
  });

  it('absent keys keep, null clears, and the previous logo is returned once', async () => {
    const { communityId, organizerId } = await createPack();
    const first = logoName(communityId);
    const second = logoName(communityId, 'webp');
    await upload(organizerId, first);
    await upload(organizerId, second);
    await setAppearance(organizerId, communityId, { accent: 'blue', logo_path: first });
    const kept = await setAppearance(organizerId, communityId, { logo_path: second });
    expect(kept.community).toMatchObject({ accent: 'blue', logo_path: second });
    expect(kept.previous_logo_path).toBe(first);
    const same = await setAppearance(organizerId, communityId, { accent: 'blue' });
    expect(same.previous_logo_path).toBeNull();
    const cleared = await setAppearance(organizerId, communityId, { accent: null, logo_path: null });
    expect(cleared.community).toMatchObject({ accent: null, logo_path: null });
    expect(cleared.previous_logo_path).toBe(second);
  });

  it('does not change updated_at (the settings form keeps working)', async () => {
    const { communityId, organizerId } = await createPack();
    const before = await admin.query('select updated_at from public.communities where id = $1', [communityId]);
    await setAppearance(organizerId, communityId, { accent: 'green' });
    const after = await admin.query('select updated_at from public.communities where id = $1', [communityId]);
    expect(after.rows[0].updated_at).toEqual(before.rows[0].updated_at);
  });

  it('refuses unknown accents and bad or foreign logo paths', async () => {
    const { communityId, organizerId } = await createPack();
    const other = await createPack();
    const foreign = logoName(other.communityId);
    await upload(other.organizerId, foreign);
    for (const accent of ['orange', 'Teal', 1, '']) {
      await expect(setAppearance(organizerId, communityId, { accent })).rejects.toMatchObject(
        raised('validation_failed:accent'),
      );
    }
    const missing = logoName(communityId);
    for (const logo_path of [
      missing, // not uploaded
      foreign, // another community's file
      `${communityId}/logo.png`,
      `${communityId}/${randomUUID()}.gif`,
      `../${communityId}/${randomUUID()}.png`,
      42,
    ]) {
      await expect(setAppearance(organizerId, communityId, { logo_path })).rejects.toMatchObject(
        raised('validation_failed:logo_path'),
      );
    }
    await expect(setAppearance(organizerId, communityId, null)).rejects.toMatchObject(raised('validation_failed:input'));
    await expect(setAppearance(organizerId, communityId, ['accent'])).rejects.toMatchObject(
      raised('validation_failed:input'),
    );
  });

  it('only active organizers of the community may change it', async () => {
    const { communityId, organizerId, memberIds } = await createPack(1);
    const other = await createPack();
    await expect(setAppearance(memberIds[0], communityId, { accent: 'blue' })).rejects.toMatchObject(raised('forbidden'));
    await expect(setAppearance(other.organizerId, communityId, { accent: 'blue' })).rejects.toMatchObject(
      raised('forbidden'),
    );
    await expect(setAppearance(organizerId, randomUUID(), { accent: 'blue' })).rejects.toMatchObject(raised('forbidden'));
    await admin.query("update public.memberships set status = 'removed' where user_id = $1", [organizerId]);
    await expect(setAppearance(organizerId, communityId, { accent: 'blue' })).rejects.toMatchObject(raised('forbidden'));
    await expect(
      asAnon((db) => rpc(db, 'set_community_appearance', [communityId, JSON.stringify({ accent: 'blue' })])),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('tables stay select-only: no direct writes of the new columns', async () => {
    const { communityId, organizerId } = await createPack();
    await expect(
      asUser(organizerId, (db) => db.query("update public.communities set accent = 'blue' where id = $1", [communityId])),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('the table refuses a malformed logo path or another community folder', async () => {
    const { communityId } = await createPack();
    const other = await createPack();
    await expect(
      admin.query('update public.communities set logo_path = $2 where id = $1', [communityId, logoName(other.communityId)]),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      admin.query("update public.communities set accent = 'orange' where id = $1", [communityId]),
    ).rejects.toMatchObject({ code: '23514' });
  });

  describe('storage policies', () => {
    it('members cannot upload; organizers only into their own folder with the name pattern', async () => {
      const { communityId, organizerId, memberIds } = await createPack(1);
      const other = await createPack();
      await expect(upload(memberIds[0], logoName(communityId))).rejects.toMatchObject({ code: '42501' });
      await expect(upload(organizerId, logoName(other.communityId))).rejects.toMatchObject({ code: '42501' });
      await expect(upload(organizerId, `${communityId}/evil.png`)).rejects.toMatchObject({ code: '42501' });
      await expect(upload(organizerId, `${communityId}/${randomUUID()}.svg`)).rejects.toMatchObject({ code: '42501' });
      await expect(upload(organizerId, `${communityId}/x/${randomUUID()}.png`)).rejects.toMatchObject({ code: '42501' });
      await expect(
        asUser(organizerId, (db) =>
          db.query("insert into storage.objects (bucket_id, name) values ('other-bucket', $1)", [logoName(communityId)]),
        ),
      ).rejects.toBeTruthy();
      await upload(organizerId, logoName(communityId));
    });

    it('non-members and removed members cannot read; nobody can overwrite', async () => {
      const { communityId, organizerId, memberIds } = await createPack(1);
      const other = await createPack();
      const name = logoName(communityId);
      await upload(organizerId, name);
      expect(await visibleLogos(other.organizerId)).toEqual([]);
      await admin.query("update public.memberships set status = 'removed' where user_id = $1", [memberIds[0]]);
      expect(await visibleLogos(memberIds[0])).toEqual([]);
      const updated = await asUser(organizerId, (db) =>
        db.query("update storage.objects set name = $2 where bucket_id = 'community-logos' and name = $1", [
          name,
          logoName(communityId),
        ]),
      );
      expect(updated.rowCount).toBe(0);
    });

    it('organizers delete their community files; members and other organizers cannot', async () => {
      const { communityId, organizerId, memberIds } = await createPack(1);
      const other = await createPack();
      const name = logoName(communityId);
      await upload(organizerId, name);
      const del = (userId: string) =>
        asUser(userId, (db) =>
          db.query("delete from storage.objects where bucket_id = 'community-logos' and name = $1", [name]),
        );
      expect((await del(memberIds[0])).rowCount).toBe(0);
      expect((await del(other.organizerId)).rowCount).toBe(0);
      expect((await del(organizerId)).rowCount).toBe(1);
    });
  });
});
