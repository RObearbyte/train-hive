/** Installing the web app to the home screen. Pure decisions; browser wiring lives in browser.ts. */

export interface InstallEnvironment {
  isWeb: boolean;
  /** Already opened from the home screen or as an installed app. */
  isStandalone: boolean;
  userAgent: string;
  maxTouchPoints: number;
  /** The browser offered its own install prompt (Chrome, Edge, Samsung Internet). */
  hasPrompt: boolean;
}

/** 'button': we can open the install prompt. 'ios': only written instructions are possible. */
export type InstallOffer = 'none' | 'button' | 'ios';

export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  // iPadOS asks for desktop sites and calls itself a Mac; Macs have no touch screen.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function installOffer(env: InstallEnvironment): InstallOffer {
  if (!env.isWeb || env.isStandalone) return 'none';
  if (env.hasPrompt) return 'button';
  return isIos(env.userAgent, env.maxTouchPoints) ? 'ios' : 'none';
}

/** The service worker is for the published web app only: in development it would serve stale files. */
export function shouldRegisterServiceWorker(env: {
  isWeb: boolean;
  isDevelopment: boolean;
  isSupported: boolean;
}): boolean {
  return env.isWeb && !env.isDevelopment && env.isSupported;
}
