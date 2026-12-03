/**
 * Sign in with Google through Supabase Auth (PKCE).
 *
 * Web: the page leaves for Google and comes back to `/auth-callback`.
 * Android: the same inside a browser tab that returns to `trainhive://auth-callback`.
 * Both finish with `completeGoogleSignIn(code)`.
 */
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { getSupabase } from '@/lib/supabase';

import { classifyAuthError } from '../domain/emailLinking';
import { AUTH_CALLBACK_PATH, paramsFromUrl, readOAuthReturn, withIntent, type OAuthIntent } from '../domain/oauth';
import { EmailAuthError } from './emailAuth';

function fail(error: unknown): never {
  throw new EmailAuthError(classifyAuthError(error), error);
}

/** Phones have no WebCrypto; without it the PKCE challenge would be sent unhashed. */
function ensurePkceCrypto(): void {
  if (Platform.OS === 'web') return;
  const target = globalThis as unknown as { crypto?: Record<string, unknown> };
  target.crypto ??= {};
  target.crypto.getRandomValues ??= Crypto.getRandomValues;
  target.crypto.subtle ??= {
    digest: (_algorithm: string, data: Uint8Array<ArrayBuffer>) =>
      Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data),
  };
}

function returnAddress(intent: OAuthIntent): string {
  const base =
    Platform.OS === 'web'
      ? `${window.location.origin}/${AUTH_CALLBACK_PATH}`
      : Linking.createURL(AUTH_CALLBACK_PATH);
  return withIntent(base, intent);
}

export type GoogleStart =
  /** Web: the browser is leaving the page. */
  | { kind: 'redirecting' }
  /** Phone: the browser tab was closed without signing in. */
  | { kind: 'cancelled' }
  /** Phone: signed in or linked. */
  | { kind: 'done' }
  /** Phone: the provider answered with an error. */
  | { kind: 'error'; errorCode: string; description: string };

export async function startGoogle(intent: OAuthIntent): Promise<GoogleStart> {
  ensurePkceCrypto();
  const native = Platform.OS !== 'web';
  const credentials = {
    provider: 'google' as const,
    options: {
      redirectTo: returnAddress(intent),
      skipBrowserRedirect: native,
      // Always let the person choose, so a shared browser does not pick an account silently.
      queryParams: { prompt: 'select_account' },
    },
  };
  const auth = getSupabase().auth;
  const { data, error } =
    intent === 'link' ? await auth.linkIdentity(credentials) : await auth.signInWithOAuth(credentials);
  if (error) fail(error);
  if (!native) return { kind: 'redirecting' };
  if (!data.url) fail(new Error('No sign-in address returned.'));

  const result = await WebBrowser.openAuthSessionAsync(data.url, returnAddress(intent));
  if (result.type !== 'success') return { kind: 'cancelled' };
  const back = readOAuthReturn(paramsFromUrl(result.url));
  if (back.kind === 'error') return { kind: 'error', errorCode: back.errorCode, description: back.description };
  if (back.kind !== 'code') return { kind: 'cancelled' };
  await completeGoogleSignIn(back.code);
  return { kind: 'done' };
}

const exchanges = new Map<string, Promise<void>>();

/**
 * Turns the returned code into a session. A code works once; on a phone both the
 * browser tab and the deep link can deliver it, so they share one exchange.
 */
export function completeGoogleSignIn(code: string): Promise<void> {
  let running = exchanges.get(code);
  if (!running) {
    ensurePkceCrypto();
    running = getSupabase()
      .auth.exchangeCodeForSession(code)
      .then(({ error }) => {
        if (error) fail(error);
      });
    exchanges.set(code, running);
  }
  return running;
}
