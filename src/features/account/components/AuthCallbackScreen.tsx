import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { useCurrentMembership } from '@/features/community/hooks/useCurrentMembership';
import { reportError } from '@/lib/logger';
import { Banner, Button, LoadingState, Screen, useTheme } from '@/ui';

import { EmailAuthError } from '../api/emailAuth';
import { completeGoogleSignIn } from '../api/googleAuth';
import { googleFailureMessage, paramsFromUrl, readOAuthReturn, returnErrorMessage } from '../domain/oauth';
import { useAccountKind } from '../hooks/useAccountKind';

/** Read once: the web address also carries errors after `#`, which the router does not parse. */
function useReturn() {
  const routeParams = useLocalSearchParams<Record<string, string>>();
  const [value] = useState(() =>
    readOAuthReturn(
      Platform.OS === 'web' && typeof window !== 'undefined' ? paramsFromUrl(window.location.href) : routeParams,
    ),
  );
  return value;
}

/** Where Google sends people back to (`/auth-callback`). */
export function AuthCallbackScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const back = useReturn();
  const account = useAccountKind();
  const membership = useCurrentMembership();
  const [done, setDone] = useState(false);
  const [failure, setFailure] = useState<string | null>(() =>
    back.kind === 'error' ? returnErrorMessage(back.errorCode, back.description) : null,
  );

  useEffect(() => {
    if (back.kind === 'code') {
      completeGoogleSignIn(back.code)
        .then(() => setDone(true))
        .catch((error: unknown) => {
          reportError('google.callback', error);
          setFailure(googleFailureMessage(error instanceof EmailAuthError ? error.kind : 'unknown'));
        });
    } else if (back.kind !== 'error') {
      router.replace('/' as Href);
    }
  }, [back, router]);

  useEffect(() => {
    if (!done || account?.kind !== 'linked' || membership.state === 'pending' || membership.state === 'error') return;
    if (membership.state === 'none') router.replace('/welcome' as Href);
    else router.replace((back.intent === 'link' ? '/profile' : '/') as Href);
  }, [done, account?.kind, membership.state, back.intent, router]);

  return (
    <Screen>
      {failure ? (
        <View style={{ gap: spacing.md, padding: spacing.lg }}>
          <Banner tone="error" message={failure} />
          <Button label="Back to TrainHive" fullWidth onPress={() => router.replace('/' as Href)} />
        </View>
      ) : (
        <LoadingState message="Signing you in" style={{ flex: 1 }} />
      )}
    </Screen>
  );
}
