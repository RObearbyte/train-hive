/** "Continue with Google": the pure parts (addresses, what came back, what to say). Calls live in `api/googleAuth.ts`. */
import { classifyAuthError, failureMessage, type AuthFailureKind } from './emailLinking';

/** 'link' adds Google to the current account; 'sign-in' opens the account that belongs to the Google login. */
export type OAuthIntent = 'link' | 'sign-in';

/** Route and path the provider sends the person back to. */
export const AUTH_CALLBACK_PATH = 'auth-callback';

/** Adds the intent to the return address (`https://site/auth-callback` or `trainhive://auth-callback`). */
export function withIntent(callbackUrl: string, intent: OAuthIntent): string {
  return `${callbackUrl}${callbackUrl.includes('?') ? '&' : '?'}intent=${intent}`;
}

export type OAuthReturn = { intent: OAuthIntent } & (
  | { kind: 'code'; code: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; errorCode: string; description: string }
  | { kind: 'empty' }
);

type Params = Record<string, string | string[] | undefined>;

function one(params: Params, key: string): string {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/** Reads what the return address carries. */
export function readOAuthReturn(params: Params): OAuthReturn {
  const intent: OAuthIntent = one(params, 'intent') === 'link' ? 'link' : 'sign-in';
  const error = one(params, 'error');
  const errorCode = one(params, 'error_code');
  if (error !== '' || errorCode !== '') {
    if (error === 'access_denied' && (errorCode === '' || errorCode === 'access_denied')) {
      return { intent, kind: 'cancelled' };
    }
    return { intent, kind: 'error', errorCode: errorCode || error, description: one(params, 'error_description') };
  }
  const code = one(params, 'code');
  return code === '' ? { intent, kind: 'empty' } : { intent, kind: 'code', code };
}

/** The query of a return address as parameters; values in the `#` part count too. */
export function paramsFromUrl(url: string): Params {
  const params: Params = {};
  const hashAt = url.indexOf('#');
  const beforeHash = hashAt < 0 ? url : url.slice(0, hashAt);
  const queryAt = beforeHash.indexOf('?');
  const parts = [queryAt < 0 ? '' : beforeHash.slice(queryAt + 1), hashAt < 0 ? '' : url.slice(hashAt + 1)];
  for (const part of parts) {
    new URLSearchParams(part).forEach((value, key) => {
      params[key] ??= value;
    });
  }
  return params;
}

export const GOOGLE_IN_USE_MESSAGE =
  'This Google account already belongs to a TrainHive account. To use that account, sign out of this one and choose "I already have an account" on the welcome screen.';

const GOOGLE_UNAVAILABLE_MESSAGE = 'Signing in with Google is not available right now. Try again later.';

export function googleFailureMessage(kind: AuthFailureKind): string {
  if (kind === 'email_in_use') return GOOGLE_IN_USE_MESSAGE;
  if (kind === 'unavailable' || kind === 'no_account') return GOOGLE_UNAVAILABLE_MESSAGE;
  if (kind === 'invalid_code') return 'That sign-in took too long or was already used. Try again.';
  if (kind === 'network' || kind === 'rate_limited') return failureMessage(kind);
  return 'Google sign-in did not work. Please try again.';
}

/** Message for an error carried by the return address. */
export function returnErrorMessage(errorCode: string, description: string): string {
  return googleFailureMessage(classifyAuthError({ code: errorCode, message: description }));
}
