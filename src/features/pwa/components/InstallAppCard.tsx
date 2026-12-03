import { useSyncExternalStore } from 'react';

import { Button, Card, Text, useTheme } from '@/ui';

import { currentInstallOffer, promptInstall, subscribeInstallOffer } from '../browser';

/** "Install TrainHive" on the web. Renders nothing in the native apps or once installed. */
export function InstallAppCard() {
  const { spacing } = useTheme();
  const offer = useSyncExternalStore(subscribeInstallOffer, currentInstallOffer, () => 'none' as const);

  if (offer === 'none') return null;

  return (
    <Card style={{ gap: spacing.sm }} testID="install-app-card">
      <Text variant="heading">Install TrainHive</Text>
      {offer === 'button' ? (
        <>
          <Text color="textMuted">Add it to your home screen and open it like any other app.</Text>
          <Button label="Install" variant="secondary" size="sm" onPress={() => void promptInstall()} />
        </>
      ) : (
        <>
          <Text color="textMuted">
            In Safari, tap the Share button, then Add to Home Screen. TrainHive then opens like any other app.
          </Text>
          <Text variant="caption" color="textMuted">
            The home screen app may not share your sign-in with Safari. Install it before you join, or add an
            email to your account first.
          </Text>
        </>
      )}
    </Card>
  );
}
