import { Stack, usePathname } from 'expo-router';

import { ContentColumn } from '@/features/shell/components/ContentColumn';
import { onboardingWidthFor } from '@/features/shell/domain/layout';
import { useLayout } from '@/features/shell/hooks/useLayout';
import { OnboardingProvider } from '@/features/onboarding/hooks/OnboardingProvider';
import { useTheme } from '@/ui';

// Where the root gate lands when it sends someone to onboarding.
export const unstable_settings = { anchor: 'welcome' };

export default function OnboardingLayout() {
  const { colors } = useTheme();
  const maxWidth = onboardingWidthFor(useLayout(), usePathname());
  return (
    <OnboardingProvider>
      <ContentColumn maxWidth={maxWidth}>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
        />
      </ContentColumn>
    </OnboardingProvider>
  );
}
