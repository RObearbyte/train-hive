import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { dispatchNotifications, type ClaimedJob, type CompleteStatus, type DispatchRpc } from '../functions/dispatch-notifications/dispatch';
import {
  encryptPayload,
  fromBase64Url,
  parseWebToken,
  toBase64Url,
  vapidAuthorization,
  type WebFetchLike,
} from '../functions/dispatch-notifications/webpush';
import { admin, asService, asUser, closeDb, createPack, grantConsents, resetData, rpc, rpcRow } from './helpers';
import { claimJobs, createAnnouncement, expoToken, jobs, registerToken } from './notifications-helpers';

beforeEach(resetData);
afterAll(closeDb);

/** A browser's side of a subscription, made with Node's crypto (independent of the code under test). */
function browser(host = 'fcm.googleapis.com', path = 'fcm/send/abc:123') {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  const p256dh = ecdh.getPublicKey().toString('base64url');
  const endpoint = `https://${host}/${path}`;
  const token = `webpush:${p256dh}:${auth.toString('base64url')}:${endpoint}`;
  const decrypt = (body: Uint8Array) => {
    const data = Buffer.from(body);
    const salt = data.subarray(0, 16);
    const idLength = data[20];
    const sender = data.subarray(21, 21 + idLength);
    const sealed = data.subarray(21 + idLength);
    const mac = (key: Buffer, ...parts: Buffer[]) => createHmac('sha256', key).update(Buffer.concat(parts)).digest();
    const one = Buffer.from([1]);
    const ikm = mac(mac(auth, ecdh.computeSecret(sender)), Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), sender, one);
    const prk = mac(salt, ikm);
    const key = mac(prk, Buffer.from('Content-Encoding: aes128gcm\0'), one).subarray(0, 16);
    const nonce = mac(prk, Buffer.from('Content-Encoding: nonce\0'), one).subarray(0, 12);
    const decipher = createDecipheriv('aes-128-gcm', key, nonce);
    decipher.setAuthTag(sealed.subarray(-16));
    const plain = Buffer.concat([decipher.update(sealed.subarray(0, -16)), decipher.final()]);
    expect(plain[plain.length - 1]).toBe(2);
    return plain.subarray(0, -1).toString('utf8');
  };
  return { token, endpoint, p256dh, auth: auth.toString('base64url'), decrypt };
}

function vapidKeys() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    publicKey: ecdh.getPublicKey().toString('base64url'),
    // Padded to 32 bytes: Node drops leading zeros.
    privateKey: Buffer.concat([Buffer.alloc(32), ecdh.getPrivateKey()]).subarray(-32).toString('base64url'),
    subject: 'mailto:push@example.com',
  };
}

describe('web push encryption and signature', () => {
  it('reproduces the example of RFC 8291', async () => {
    const body = await encryptPayload(
      Buffer.from('V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24', 'base64url').toString('utf8'),
      {
        p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      {
        salt: fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw'),
        senderKeys: {
          publicKey: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
          privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
        },
      },
    );
    // The RFC gives the header and the ciphertext separately (the header is not a multiple of 3 bytes).
    const expected = Buffer.concat(
      [
        'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
        '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
      ].map((part) => Buffer.from(part, 'base64url')),
    );
    expect(toBase64Url(body)).toBe(expected.toString('base64url'));
  });

  it('signs a VAPID token for the push service of the endpoint', async () => {
    const keys = vapidKeys();
    const header = await vapidAuthorization('https://web.push.apple.com/QGk', keys, 1_000_000_000_000);
    const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header)!;
    expect(k).toBe(keys.publicKey);
    const [head, claims, signature] = jwt.split('.');
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual({
      aud: 'https://web.push.apple.com',
      exp: 1_000_000_000 + 43_200,
      sub: keys.subject,
    });
    const point = Buffer.from(keys.publicKey, 'base64url');
    const publicKey = createPublicKey({
      format: 'jwk',
      key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') },
    });
    expect(
      verify('sha256', Buffer.from(`${head}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')),
    ).toBe(true);
  });

  it('only sends to the browsers’ push services', () => {
    expect(parseWebToken(browser().token)).not.toBeNull();
    for (const host of ['updates.push.services.mozilla.com', 'web.push.apple.com', 'wns2-am3p.notify.windows.com']) {
      expect(parseWebToken(browser(host).token), host).not.toBeNull();
    }
    for (const host of ['example.com', 'fcm.googleapis.com.evil.test', 'evilpush.apple.com', 'localhost', 'fcm.googleapis.com:8443', 'user@fcm.googleapis.com']) {
      expect(parseWebToken(browser(host).token), host).toBeNull();
    }
  });
});

describe('register_push_token for browser subscriptions', () => {
  async function member() {
    const pack = await createPack(1);
    await grantConsents(pack.memberIds[0], ['push_notifications']);
    return pack;
  }
  const register = (userId: string, token: string, platform: string) =>
    asUser(userId, (db) => rpcRow(db, 'register_push_token', [token, platform, 'Browser']));

  it('stores a subscription of a known push service as platform web', async () => {
    const pack = await member();
    const sub = browser('updates.push.services.mozilla.com', 'wpush/v2/gAAAAAB-_x');
    await register(pack.memberIds[0], sub.token, 'web');
    const { rows } = await admin.query('select token, platform from public.device_push_tokens');
    expect(rows).toEqual([{ token: sub.token, platform: 'web' }]);
  });

  it('refuses other addresses, other platforms and broken keys', async () => {
    const pack = await member();
    const good = browser();
    for (const [token, platform] of [
      [browser('example.com').token, 'web'],
      [browser('fcm.googleapis.com.evil.test').token, 'web'],
      [browser('fcm.googleapis.com:8443').token, 'web'],
      [good.token, 'android'],
      [good.token.replace(':https://', ':http://'), 'web'],
      [`webpush:short:${good.auth}:${good.endpoint}`, 'web'],
      [`${good.token}/${'a'.repeat(700)}`, 'web'],
    ]) {
      await expect(register(pack.memberIds[0], token, platform), token).rejects.toThrow('validation_failed:token');
    }
    // An Expo token with a nonsense platform still names the platform.
    await expect(register(pack.memberIds[0], expoToken('a'), 'toaster')).rejects.toThrow('validation_failed:platform');
  });
});

describe('dispatching to browsers', () => {
  const realRpc: DispatchRpc = {
    claimJobs: (limit, worker) => claimJobs(worker, limit) as Promise<ClaimedJob[]>,
    completeJob: (id: string, status: CompleteStatus, error, retryIn) =>
      asService((db) => rpc(db, 'complete_notification_job', [id, status, error, retryIn])),
    invalidateTokens: (tokens, error) => asService((db) => rpc(db, 'invalidate_push_tokens', [tokens, error])),
  };

  async function scene() {
    const pack = await createPack(1);
    await grantConsents(pack.memberIds[0], ['push_notifications']);
    const sub = browser();
    await registerToken(pack.memberIds[0], sub.token, 'web');
    await createAnnouncement(pack.organizerId, pack.communityId, { title: 'Hello', body: 'Bring water' });
    return { pack, sub };
  }

  const noExpo = async () => {
    throw new Error('Expo must not be called');
  };

  function pushService(status: (url: string) => number = () => 201) {
    const calls: { url: string; headers: Record<string, string>; body: Uint8Array }[] = [];
    const fetch: WebFetchLike = async (url, init) => {
      calls.push({ url, headers: init.headers, body: init.body });
      return { status: status(url), headers: { get: () => null } };
    };
    return { calls, fetch };
  }

  const run = (service: { fetch: WebFetchLike } | null, expo: Parameters<typeof dispatchNotifications>[0]['fetch'] = noExpo) =>
    dispatchNotifications({
      rpc: realRpc,
      fetch: expo,
      worker: 'web-test',
      webPush: service ? { keys: vapidKeys(), fetch: service.fetch } : undefined,
      log: () => undefined,
    });

  it('sends one encrypted request the browser can read and completes the job', async () => {
    const { sub } = await scene();
    const service = pushService();
    const summary = await run(service);
    expect(summary).toMatchObject({ claimed: 1, sent: 1, messagesOk: 1, expoRequests: 0 });
    expect(service.calls).toHaveLength(1);
    expect(service.calls[0].url).toBe(sub.endpoint);
    expect(service.calls[0].headers['content-encoding']).toBe('aes128gcm');
    expect(Number(service.calls[0].headers.ttl)).toBeGreaterThan(0);
    const message = JSON.parse(sub.decrypt(service.calls[0].body));
    expect(message.title).toContain('Hello');
    expect(message.data.deepLink).toMatch(/^\/announcements\//);
  });

  it('drops a subscription the browser gave up (410)', async () => {
    await scene();
    const summary = await run(pushService(() => 410));
    expect(summary).toMatchObject({ skipped: 1, tokensInvalidated: 1 });
    const { rows } = await admin.query('select invalidated_at is not null as gone from public.device_push_tokens');
    expect(rows).toEqual([{ gone: true }]);
  });

  it('retries when the push service is busy', async () => {
    await scene();
    expect(await run(pushService(() => 503))).toMatchObject({ failed: 1, sent: 0 });
    expect((await jobs()).map((j) => j.status)).toEqual(['failed']);
  });

  it('without VAPID keys a browser-only job ends, and a phone of the same person still gets it', async () => {
    const { pack } = await scene();
    await registerToken(pack.memberIds[0], expoToken('phone'), 'android');
    const sentToExpo: string[] = [];
    const summary = await run(null, async (_url, init) => {
      const messages = JSON.parse(init.body) as { to: string }[];
      sentToExpo.push(...messages.map((m) => m.to));
      return { status: 200, headers: { get: () => null }, json: async () => ({ data: messages.map(() => ({ status: 'ok', id: 't' })) }) };
    });
    expect(sentToExpo).toEqual([expoToken('phone')]);
    expect(summary).toMatchObject({ sent: 1, dead: 0 });
  });

  it('browser and phone together: one job, both delivered', async () => {
    const { pack } = await scene();
    await registerToken(pack.memberIds[0], expoToken('phone'), 'android');
    const service = pushService();
    const summary = await run(service, async (_url, init) => {
      const messages = JSON.parse(init.body) as unknown[];
      return { status: 200, headers: { get: () => null }, json: async () => ({ data: messages.map(() => ({ status: 'ok', id: 't' })) }) };
    });
    expect(service.calls).toHaveLength(1);
    expect(summary).toMatchObject({ claimed: 1, sent: 1, messagesOk: 2, expoRequests: 1 });
  });
});
