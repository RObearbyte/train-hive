import { useState } from 'react';
import { View } from 'react-native';

import { reportError } from '@/lib/logger';
import { Banner, Button, useTheme } from '@/ui';

import { EmailAuthError } from '../api/emailAuth';
import { startGoogle } from '../api/googleAuth';
import { googleFailureMessage, returnErrorMessage, type OAuthIntent } from '../domain/oauth';

export function GoogleButton({
  intent,
  onDone,
  testID,
}: {
  intent: OAuthIntent;
  /** Called on a phone once signed in or linked; on the web the page leaves instead. */
  onDone?: () => void;
  testID?: string;
}) {
  const { spacing } = useTheme();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const press = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await startGoogle(intent);
      if (result.kind === 'redirecting') return;
      if (result.kind === 'error') setMessage(returnErrorMessage(result.errorCode, result.description));
      setBusy(false);
      if (result.kind === 'done') onDone?.();
    } catch (error) {
      reportError('google.start', error);
      setMessage(googleFailureMessage(error instanceof EmailAuthError ? error.kind : 'unknown'));
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      {message ? <Banner tone="error" message={message} /> : null}
      <Button
        label="Continue with Google"
        variant="secondary"
        fullWidth
        disabled={busy}
        onPress={() => void press()}
        testID={testID}
      />
    </View>
  );
}
