/**
 * The web version of `pushNative.ts` (Metro picks this file for the web build): browser push
 * through the service worker. Same exports, so the provider and the tap handling are shared.
 */
import type { PushPlatform } from '@/lib/database.types';

import type { PushEnvironment, PushPermission } from '../domain/pushState';
import {
  base64UrlToBytes,
  browserLabel,
  bytesToBase64Url,
  clearLaunchPush,
  parseVapidPublicKey,
  peekLaunchPush,
  webPushSupport,
  webToken,
} from '../domain/webPush';

export const ANDROID_CHANNEL_ID = 'default';

export type PermissionInfo = { permission: PushPermission; canAskAgain: boolean };

export type NotificationTap = { data: unknown; identifier: string };

const inBrowser = () => typeof window !== 'undefined' && typeof navigator !== 'undefined';

function support() {
  if (!inBrowser()) return 'unsupported' as const;
  return webPushSupport({
    hasServiceWorker: 'serviceWorker' in navigator,
    hasPushManager: 'PushManager' in window,
    hasNotification: 'Notification' in window,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    isStandalone:
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as { standalone?: boolean }).standalone === true,
  });
}

/** On the web the "project id" is the public VAPID key of the build. */
export function readProjectId(): string | null {
  return parseVapidPublicKey(process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY);
}

export function readPushEnvironment(): PushEnvironment {
  return { platform: 'web', isExpoGo: false, hasProjectId: readProjectId() !== null, web: support() };
}

export function deviceLabel(): string | null {
  return inBrowser() ? browserLabel(navigator.userAgent) : null;
}

export function pushPlatform(): PushPlatform {
  return 'web';
}

function currentPermission(): PermissionInfo {
  const state = 'Notification' in window ? window.Notification.permission : 'denied';
  if (state === 'granted') return { permission: 'granted', canAskAgain: true };
  // Once blocked, a page cannot ask again.
  if (state === 'denied') return { permission: 'denied', canAskAgain: false };
  return { permission: 'undetermined', canAskAgain: true };
}

export async function readPermission(): Promise<PermissionInfo> {
  return currentPermission();
}

/** Must run straight from a tap: browsers refuse the question otherwise. */
export async function requestPermission(): Promise<PermissionInfo> {
  await window.Notification.requestPermission();
  return currentPermission();
}

export async function ensureAndroidChannel(): Promise<void> {}

/** The service worker shows every push, open app or not. */
export function installForegroundHandler(): void {}

async function registration(): Promise<ServiceWorkerRegistration> {
  // Registered at start in the published app (features/pwa); here also for development.
  if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}

function tokenOf(subscription: PushSubscription): string {
  const token = webToken({
    endpoint: subscription.endpoint,
    p256dh: subscription.getKey('p256dh'),
    auth: subscription.getKey('auth'),
  });
  if (token === null) throw new Error('This browser gave a push subscription TrainHive cannot use.');
  return token;
}

/** Subscribes this browser (or reads its subscription) and returns it as the stored token. */
export async function fetchExpoPushToken(publicKey: string): Promise<string> {
  const manager = (await registration()).pushManager;
  let subscription = await manager.getSubscription();
  const used = subscription?.options.applicationServerKey;
  // The server's keys changed: the old subscription would be refused.
  if (subscription && used && bytesToBase64Url(used) !== publicKey) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await manager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64UrlToBytes(publicKey),
  });
  return tokenOf(subscription);
}

async function existingSubscription(): Promise<PushSubscription | null> {
  const found = await navigator.serviceWorker.getRegistration();
  return (await found?.pushManager.getSubscription()) ?? null;
}

/** The token of an existing subscription; never creates one. */
export async function currentPushToken(): Promise<string | null> {
  const subscription = await existingSubscription();
  return subscription ? tokenOf(subscription) : null;
}

/** Ends the browser's subscription (sign-out). */
export async function forgetPushDevice(): Promise<void> {
  await (await existingSubscription())?.unsubscribe();
}

export function onPushTokenChanged(_listener: (deviceToken: string) => void): () => void {
  // A replaced subscription is picked up by the registration on return to the app.
  return () => undefined;
}

type WorkerMessage = { type?: unknown; data?: unknown };

function onWorkerMessage(type: string, listener: (data: unknown) => void): () => void {
  if (!inBrowser() || !('serviceWorker' in navigator)) return () => undefined;
  const handle = (event: MessageEvent<WorkerMessage>) => {
    if (event.data?.type === type) listener(event.data.data);
  };
  navigator.serviceWorker.addEventListener('message', handle);
  navigator.serviceWorker.startMessages();
  return () => navigator.serviceWorker.removeEventListener('message', handle);
}

function tapOf(data: unknown): NotificationTap {
  const id = (data as { notificationId?: unknown } | null)?.notificationId;
  return { data, identifier: typeof id === 'string' ? id : 'web-push' };
}

export function onNotificationReceived(listener: () => void): () => void {
  return onWorkerMessage('trainhive-push', () => listener());
}

export function onNotificationTap(listener: (tap: NotificationTap) => void): () => void {
  return onWorkerMessage('trainhive-push-tap', (data) => listener(tapOf(data)));
}

/** The tap that opened this window, if any. */
export async function readLaunchTap(): Promise<NotificationTap | null> {
  const data = peekLaunchPush();
  return data === null ? null : tapOf(data);
}

export async function clearLaunchTap(): Promise<void> {
  clearLaunchPush();
}

/** A page cannot open the browser's settings; the settings screen explains instead. */
export async function openSystemSettings(): Promise<void> {}
