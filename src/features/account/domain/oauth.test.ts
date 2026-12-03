import { describe, expect, it } from 'vitest';

import { GOOGLE_IN_USE_MESSAGE, paramsFromUrl, readOAuthReturn, returnErrorMessage, withIntent } from './oauth';

describe('withIntent', () => {
  it('adds the intent to the return address', () => {
    expect(withIntent('https://train-hive.app/auth-callback', 'link')).toBe(
      'https://train-hive.app/auth-callback?intent=link',
    );
    expect(withIntent('trainhive://auth-callback?x=1', 'sign-in')).toBe('trainhive://auth-callback?x=1&intent=sign-in');
  });
});

describe('readOAuthReturn', () => {
  it('reads the code and the intent', () => {
    expect(readOAuthReturn(paramsFromUrl('trainhive://auth-callback?intent=link&code=abc'))).toEqual({
      intent: 'link',
      kind: 'code',
      code: 'abc',
    });
  });

  it('treats an unknown intent as sign-in', () => {
    expect(readOAuthReturn({ intent: 'other', code: 'abc' }).intent).toBe('sign-in');
  });

  it('tells a cancellation from an error, also when it arrives after #', () => {
    expect(readOAuthReturn({ error: 'access_denied' }).kind).toBe('cancelled');
    const failed = readOAuthReturn(
      paramsFromUrl('https://x/auth-callback?intent=link#error=server_error&error_code=identity_already_exists'),
    );
    expect(failed).toMatchObject({ intent: 'link', kind: 'error', errorCode: 'identity_already_exists' });
  });

  it('reports an address with nothing in it', () => {
    expect(readOAuthReturn({}).kind).toBe('empty');
  });
});

describe('returnErrorMessage', () => {
  it('explains an already used Google account', () => {
    expect(returnErrorMessage('identity_already_exists', '')).toBe(GOOGLE_IN_USE_MESSAGE);
  });

  it('says it is unavailable when linking or the provider is switched off', () => {
    for (const code of ['manual_linking_disabled', 'provider_disabled']) {
      expect(returnErrorMessage(code, '')).toMatch(/not available/);
    }
  });
});
