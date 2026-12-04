/**
 * Push notifications in the web app: the pure parts (what this browser can do, how a subscription
 * is stored, what a notification tap that opened the app carries). Browser calls live in
 * `api/pushNative.web.ts`; the display of a push lives in `public/sw.js`.
 */
import { isIos } from '@/features/pwa/domain/install';

/** 'needs_install': iPhone and iPad give push only to the app added to the Home Screen. */
export type WebPushSupport = 'ok' | 'needs_install' | 'unsupported';

export function webPushSupport(env: {
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  userAgent: string;
  maxTouchPoints: number;
  isStandalone: boolean;
}): WebPushSupport {
  if (isIos(env.userAgent, env.maxTouchPoints) && !env.isStandalone) return 'needs_install';
  return env.hasServiceWorker && env.hasPushManager && env.hasNotification ? 'ok' : 'unsupported';
}

/** The public VAPID key the web build was made with: an uncompressed P-256 point, base64url. */
export function parseVapidPublicKey(value: string | undefined): string | null {
  const key = value?.trim() ?? '';
  return /^B[A-Za-z0-9_-]{86}$/.test(key) ? key : null;
}

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function bytesToBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The server's limit (migration 20261206000100). */
const MAX_TOKEN_LENGTH = 700;

/** One subscription as the token the server stores: `webpush:<p256dh>:<auth>:<endpoint>`. */
export function webToken(subscription: {
  endpoint: string;
  p256dh: ArrayBuffer | null;
  auth: ArrayBuffer | null;
}): string | null {
  const { endpoint, p256dh, auth } = subscription;
  if (!p256dh || !auth || !endpoint.startsWith('https://')) return null;
  const token = `webpush:${bytesToBase64Url(p256dh)}:${bytesToBase64Url(auth)}:${endpoint}`;
  return token.length <= MAX_TOKEN_LENGTH ? token : null;
}

/** "Chrome on Android": the `device_label` shown in the data export. */
export function browserLabel(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /SamsungBrowser/.test(userAgent)
      ? 'Samsung Internet'
      : /Firefox|FxiOS/.test(userAgent)
        ? 'Firefox'
        : /Chrome|CriOS/.test(userAgent)
          ? 'Chrome'
          : /Safari/.test(userAgent)
            ? 'Safari'
            : 'Browser';
  const system = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone/.test(userAgent)
      ? 'iPhone'
      : /iPad/.test(userAgent)
        ? 'iPad'
        : /Windows/.test(userAgent)
          ? 'Windows'
          : /Mac OS X/.test(userAgent)
            ? 'Mac'
            : /Linux/.test(userAgent)
              ? 'Linux'
              : null;
  return system ? `${browser} on ${system}` : browser;
}

/** The query parameter the service worker uses when a tap has to open a new window. */
export const PUSH_QUERY_PARAM = 'push';

/**
 * Reads that parameter. Returns the notification's data (untrusted: the app only follows
 * allowlisted routes) and the address without it.
 */
export function readPushQuery(href: string): { data: unknown; cleaned: string } | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const raw = url.searchParams.get(PUSH_QUERY_PARAM);
  if (raw === null) return null;
  url.searchParams.delete(PUSH_QUERY_PARAM);
  return { data: jsonOrNull(raw), cleaned: `${url.pathname}${url.search}${url.hash}` };
}

/** Anything unreadable is not ours: the address is still cleaned. */
function jsonOrNull(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

let launch: unknown = null;

/** Call once at start, before the router rewrites the address. */
export function captureLaunchPush(): void {
  if (typeof window === 'undefined') return;
  const found = readPushQuery(window.location.href);
  if (!found) return;
  launch = found.data;
  window.history.replaceState(window.history.state, '', found.cleaned);
}

export function peekLaunchPush(): unknown {
  return launch;
}

export function clearLaunchPush(): void {
  launch = null;
}
