import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { derivePushState, isPushNativeAvailable, pushStateView, type PushEnvironment } from './pushState';
import {
  base64UrlToBytes,
  browserLabel,
  bytesToBase64Url,
  parseVapidPublicKey,
  readPushQuery,
  webPushSupport,
  webToken,
} from './webPush';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
const ALL = { hasServiceWorker: true, hasPushManager: true, hasNotification: true, maxTouchPoints: 5, isStandalone: false };

describe('what the browser can do', () => {
  it('needs the three browser features; iPhones need the installed app', () => {
    expect(webPushSupport({ ...ALL, userAgent: ANDROID })).toBe('ok');
    expect(webPushSupport({ ...ALL, userAgent: ANDROID, hasPushManager: false })).toBe('unsupported');
    expect(webPushSupport({ ...ALL, userAgent: IPHONE, hasPushManager: false })).toBe('needs_install');
    expect(webPushSupport({ ...ALL, userAgent: IPHONE, isStandalone: true })).toBe('ok');
  });

  it('drives the same states as the phone app, with browser wording', () => {
    const env: PushEnvironment = { platform: 'web', isExpoGo: false, hasProjectId: true, web: 'ok' };
    const state = (over: Partial<PushEnvironment>) =>
      derivePushState({ env: { ...env, ...over }, consent: true, permission: 'denied', canAskAgain: false, registration: 'idle' });
    expect(state({})).toBe('denied_blocked');
    expect(
      derivePushState({ env, consent: false, permission: 'denied', canAskAgain: false, registration: 'idle' }),
    ).toBe('denied_blocked');
    expect(state({ web: 'needs_install' })).toBe('needs_install');
    expect(state({ web: 'unsupported' })).toBe('unsupported_platform');
    expect(state({ hasProjectId: false })).toBe('not_configured');
    expect(isPushNativeAvailable(env)).toBe(true);
    expect(isPushNativeAvailable({ ...env, hasProjectId: false })).toBe(false);
    expect(isPushNativeAvailable({ ...env, web: 'needs_install' })).toBe(false);
    expect(pushStateView('denied_blocked', 'web').action).toBeNull();
    expect(pushStateView('denied_blocked', 'android').action).toBe('open_settings');
  });
});

describe('subscription and keys', () => {
  const p256dh = new Uint8Array(65).fill(4).buffer;
  const auth = new Uint8Array(16).fill(250).buffer;

  it('stores a subscription as one token', () => {
    const token = webToken({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', p256dh, auth });
    expect(token).toMatch(/^webpush:[A-Za-z0-9_-]{87}:[A-Za-z0-9_-]{22}:https:\/\/fcm\.googleapis\.com\/fcm\/send\/x$/);
    expect(webToken({ endpoint: 'http://x', p256dh, auth })).toBeNull();
    expect(webToken({ endpoint: 'https://x', p256dh: null, auth })).toBeNull();
    expect(webToken({ endpoint: `https://x/${'a'.repeat(700)}`, p256dh, auth })).toBeNull();
  });

  it('reads only a well formed public key', () => {
    const key = bytesToBase64Url(new Uint8Array(65).fill(4));
    expect(parseVapidPublicKey(` ${key} `)).toBe(key);
    expect(bytesToBase64Url(base64UrlToBytes(key))).toBe(key);
    expect(parseVapidPublicKey(undefined)).toBeNull();
    expect(parseVapidPublicKey('nonsense')).toBeNull();
  });

  it('names the browser', () => {
    expect(browserLabel(ANDROID)).toBe('Chrome on Android');
    expect(browserLabel(IPHONE)).toBe('Safari on iPhone');
  });

  it('takes a tap out of the address', () => {
    const data = { deepLink: '/announcements/a', notificationId: 'n' };
    expect(readPushQuery(`https://app.test/?push=${encodeURIComponent(JSON.stringify(data))}&x=1`)).toEqual({
      data,
      cleaned: '/?x=1',
    });
    expect(readPushQuery('https://app.test/?push=%7Bbroken')).toEqual({ data: null, cleaned: '/' });
    expect(readPushQuery('https://app.test/trainings')).toBeNull();
  });
});

describe('the service worker', () => {
  function worker(windows: { postMessage: (m: unknown) => void; focus: () => Promise<void> }[]) {
    const handlers: Record<string, (event: unknown) => void> = {};
    const shown: { title: string; options: Record<string, unknown> }[] = [];
    const opened: string[] = [];
    const self = {
      location: { origin: 'https://app.test' },
      addEventListener: (type: string, handler: (event: unknown) => void) => (handlers[type] = handler),
      registration: { showNotification: async (title: string, options: Record<string, unknown>) => void shown.push({ title, options }) },
      clients: { matchAll: async () => windows, openWindow: async (url: string) => void opened.push(url) },
    };
    new Function('self', readFileSync(join(process.cwd(), 'public/sw.js'), 'utf8'))(self);
    const fire = async (type: string, event: Record<string, unknown>) => {
      let done: Promise<unknown> = Promise.resolve();
      handlers[type]({ ...event, waitUntil: (p: Promise<unknown>) => (done = p) });
      await done;
    };
    return { fire, shown, opened };
  }

  it('shows every push, even an unreadable one, and tells open windows', async () => {
    const posted: unknown[] = [];
    const sw = worker([{ postMessage: (m) => posted.push(m), focus: async () => undefined }]);
    await sw.fire('push', { data: { json: () => ({ title: 'On!', body: 'See you', data: { notificationId: 'n1' } }) } });
    await sw.fire('push', { data: { json: () => JSON.parse('{') } });
    expect(sw.shown.map((s) => s.title)).toEqual(['On!', 'TrainHive']);
    expect(sw.shown[0].options).toMatchObject({ body: 'See you', tag: 'n1' });
    expect(posted).toEqual([{ type: 'trainhive-push' }, { type: 'trainhive-push' }]);
  });

  it('a tap goes to the open app, or opens it with the data', async () => {
    const data = { deepLink: '/trainings/t' };
    const notification = { data, close: () => undefined };
    const posted: unknown[] = [];
    const open = worker([{ postMessage: (m) => posted.push(m), focus: async () => undefined }]);
    await open.fire('notificationclick', { notification });
    expect(posted).toEqual([{ type: 'trainhive-push-tap', data }]);
    expect(open.opened).toEqual([]);

    const closed = worker([]);
    await closed.fire('notificationclick', { notification });
    expect(readPushQuery(`https://app.test${closed.opened[0]}`)?.data).toEqual(data);
  });
});
