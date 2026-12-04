/**
 * Web Push for browser subscriptions: message encryption (RFC 8291, `aes128gcm`) and the VAPID
 * sender signature (RFC 8292). Pure module on WebCrypto only, so the same code runs in the Edge
 * Function and in the tests. Nothing here logs a subscription or a payload.
 */

export const WEB_PUSH_PREFIX = 'webpush:';

/** The browsers' push services. The database accepts the same list (migration 20261206000100). */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;

export interface WebSubscription {
  endpoint: string;
  /** The browser's public key, 65 bytes, base64url. */
  p256dh: string;
  /** The browser's authentication secret, 16 bytes, base64url. */
  auth: string;
}

/** `webpush:<p256dh>:<auth>:<endpoint>`, or null when it is not one we may send to. */
export function parseWebToken(token: string): WebSubscription | null {
  const match = /^webpush:([A-Za-z0-9_-]{87}):([A-Za-z0-9_-]{22}):(https:\/\/.+)$/.exec(token);
  if (!match) return null;
  let url: URL;
  try {
    url = new URL(match[3]);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || !PUSH_HOSTS.test(url.hostname)) {
    return null;
  }
  return { p256dh: match[1], auth: match[2], endpoint: match[3] };
}

type Bytes = Uint8Array<ArrayBuffer>;

export function fromBase64Url(value: string): Bytes {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const text = (value: string): Bytes => new Uint8Array(new TextEncoder().encode(value));

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

async function hmac(key: Bytes, data: Bytes): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

/** JWK of a P-256 key from the uncompressed public point and, for private keys, the scalar. */
function jwk(publicKey: Uint8Array, privateKey?: string) {
  if (publicKey.length !== 65 || publicKey[0] !== 4) throw new Error('Not a P-256 public key.');
  return {
    kty: 'EC',
    crv: 'P-256',
    x: toBase64Url(publicKey.subarray(1, 33)),
    y: toBase64Url(publicKey.subarray(33, 65)),
    ...(privateKey ? { d: privateKey } : {}),
  };
}

export interface EncryptionOptions {
  /** Fixed values for the RFC test vector; random when omitted. */
  salt?: Bytes;
  senderKeys?: { publicKey: string; privateKey: string };
}

/** The request body for one subscription: header (salt, record size, sender key) and one record. */
export async function encryptPayload(
  payload: string,
  subscription: Pick<WebSubscription, 'p256dh' | 'auth'>,
  options: EncryptionOptions = {},
): Promise<Bytes> {
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' } as const;
  const receiver = fromBase64Url(subscription.p256dh);
  const receiverKey = await crypto.subtle.importKey('raw', receiver, ecdh, false, []);

  let senderPublic: Bytes;
  let senderPrivate: CryptoKey;
  if (options.senderKeys) {
    senderPublic = fromBase64Url(options.senderKeys.publicKey);
    senderPrivate = await crypto.subtle.importKey(
      'jwk',
      jwk(senderPublic, options.senderKeys.privateKey),
      ecdh,
      false,
      ['deriveBits'],
    );
  } else {
    const pair = (await crypto.subtle.generateKey(ecdh, false, ['deriveBits'])) as CryptoKeyPair;
    senderPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    senderPrivate = pair.privateKey;
  }

  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: receiverKey }, senderPrivate, 256),
  );
  const one = new Uint8Array([1]);
  const keyInfo = concat(text('WebPush: info\0'), receiver, senderPublic);
  const ikm = await hmac(await hmac(fromBase64Url(subscription.auth), shared), concat(keyInfo, one));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(text('Content-Encoding: aes128gcm\0'), one))).slice(0, 16);
  const nonce = (await hmac(prk, concat(text('Content-Encoding: nonce\0'), one))).slice(0, 12);

  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  // 0x02 marks the last (here the only) record.
  const record = concat(text(payload), new Uint8Array([2]));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, record));

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096);
  return concat(salt, recordSize, new Uint8Array([senderPublic.length]), senderPublic, sealed);
}

export interface VapidKeys {
  /** Uncompressed P-256 point, base64url; the web app is built with the same value. */
  publicKey: string;
  /** The private scalar, base64url. Server secret. */
  privateKey: string;
  /** `mailto:` or `https:` address the push services may use to reach the sender. */
  subject: string;
}

/** The `Authorization` header proving the push comes from this app's server (valid 12 hours). */
export async function vapidAuthorization(endpoint: string, keys: VapidKeys, nowMs: number): Promise<string> {
  const part = (value: object) => toBase64Url(text(JSON.stringify(value)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(nowMs / 1000) + 12 * 3600,
    sub: keys.subject,
  })}`;
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk(fromBase64Url(keys.publicKey), keys.privateKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(unsigned));
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

export type WebFetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: Uint8Array<ArrayBuffer>; signal?: AbortSignal; redirect: 'error' },
) => Promise<{ status: number; headers: { get(name: string): string | null } }>;

export interface WebPushRequest {
  url: string;
  headers: Record<string, string>;
  body: Bytes;
}

export async function buildWebPushRequest(
  subscription: WebSubscription,
  payload: string,
  ttlSeconds: number,
  keys: VapidKeys,
  nowMs: number,
): Promise<WebPushRequest> {
  return {
    url: subscription.endpoint,
    headers: {
      authorization: await vapidAuthorization(subscription.endpoint, keys, nowMs),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: String(ttlSeconds),
      urgency: 'high',
    },
    body: await encryptPayload(payload, subscription),
  };
}
