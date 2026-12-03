import { describe, expect, it } from 'vitest';

import { installOffer, isIos, shouldRegisterServiceWorker, type InstallEnvironment } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

const env = (over: Partial<InstallEnvironment> = {}): InstallEnvironment => ({
  isWeb: true,
  isStandalone: false,
  userAgent: ANDROID,
  maxTouchPoints: 5,
  hasPrompt: false,
  ...over,
});

describe('isIos', () => {
  it('recognizes iPhone and an iPad that calls itself a Mac', () => {
    expect(isIos(IPHONE, 5)).toBe(true);
    expect(isIos(IPAD_DESKTOP, 5)).toBe(true);
  });

  it('does not take a Mac or an Android phone for iOS', () => {
    expect(isIos(IPAD_DESKTOP, 0)).toBe(false);
    expect(isIos(ANDROID, 5)).toBe(false);
  });
});

describe('installOffer', () => {
  it('offers a button when the browser can prompt', () => {
    expect(installOffer(env({ hasPrompt: true }))).toBe('button');
  });

  it('explains the steps on iPhone', () => {
    expect(installOffer(env({ userAgent: IPHONE }))).toBe('ios');
  });

  it('offers nothing in the native app, once installed, or when the browser cannot install', () => {
    expect(installOffer(env({ isWeb: false, hasPrompt: true }))).toBe('none');
    expect(installOffer(env({ isStandalone: true, userAgent: IPHONE }))).toBe('none');
    expect(installOffer(env())).toBe('none');
  });
});

describe('shouldRegisterServiceWorker', () => {
  it('registers only for the published web app in a supporting browser', () => {
    expect(shouldRegisterServiceWorker({ isWeb: true, isDevelopment: false, isSupported: true })).toBe(true);
    expect(shouldRegisterServiceWorker({ isWeb: false, isDevelopment: false, isSupported: true })).toBe(false);
    expect(shouldRegisterServiceWorker({ isWeb: true, isDevelopment: true, isSupported: true })).toBe(false);
    expect(shouldRegisterServiceWorker({ isWeb: true, isDevelopment: false, isSupported: false })).toBe(false);
  });
});
