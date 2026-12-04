/** Browser wiring for the installable web app. Everything here does nothing in the native apps. */
import { Platform } from 'react-native';

import { captureLaunchPush } from '@/features/notifications/domain/webPush';
import { reportError } from '@/lib/logger';

import { installOffer, shouldRegisterServiceWorker, type InstallOffer } from './domain/install';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

let promptEvent: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

const inBrowser = () => Platform.OS === 'web' && typeof window !== 'undefined';

/** Call once, early: the browser announces that installing is possible soon after the page loads. */
export function startPwa(): void {
  if (!inBrowser()) return;
  // A notification tap that opened this window: take its data out of the address first.
  captureLaunchPush();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    installed = true;
    notify();
  });
  const register = shouldRegisterServiceWorker({
    isWeb: true,
    isDevelopment: __DEV__,
    isSupported: 'serviceWorker' in navigator,
  });
  if (register) {
    navigator.serviceWorker
      .register('/sw.js')
      .catch((error: unknown) => reportError('pwa.register', error));
  }
}

export function subscribeInstallOffer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function currentInstallOffer(): InstallOffer {
  if (!inBrowser()) return 'none';
  const standalone =
    installed ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true;
  return installOffer({
    isWeb: true,
    isStandalone: standalone,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    hasPrompt: promptEvent !== null,
  });
}

/** Opens the browser's own install dialog. The browser allows each offer to be used once. */
export async function promptInstall(): Promise<void> {
  const event = promptEvent;
  if (!event) return;
  promptEvent = null;
  try {
    await event.prompt();
  } catch (error) {
    reportError('pwa.prompt', error);
  } finally {
    notify();
  }
}
