import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BackendNotConfigured } from '@/features/community/components/BackendNotConfigured';
import { ActiveCommunityProvider } from '@/features/community/hooks/ActiveCommunityProvider';
import { SessionProvider } from '@/features/community/hooks/SessionProvider';
import { useAppGate } from '@/features/community/hooks/useAppGate';
import { capturePendingJoinFromLocation } from '@/features/onboarding/domain/pendingJoin';
import { startPwa } from '@/features/pwa/browser';
import { useDocumentTitle } from '@/features/shell/hooks/useDocumentTitle';
import { bindQueryLifecycle, queryClient } from '@/lib/queryClient';
import { isSupabaseConfigured } from '@/lib/supabase';
import { ErrorState, LoadingState, Screen, useAppFonts, useTheme } from '@/ui';

// Keep the native splash up until the session gate knows where to go, so a
// returning member never sees onboarding flash by.
void SplashScreen.preventAutoHideAsync();
bindQueryLifecycle();
// Web join link (/join#code=...): take the code out of the address bar before anything else runs.
capturePendingJoinFromLocation();
// Web only: offline page, cached app files and the "Install" offer.
startPwa();

function useNavigationTheme() {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };
}

function RootNavigator() {
  const { route, errorMessage, retry } = useAppGate();
  const { colors } = useTheme();
  useDocumentTitle();

  useEffect(() => {
    if (route !== 'loading') SplashScreen.hide();
  }, [route]);

  if (route === 'loading') {
    // Behind the splash on a cold start; visible only after a retry.
    return (
      <Screen>
        <LoadingState style={{ flex: 1 }} />
      </Screen>
    );
  }

  if (route === 'error') {
    return (
      <Screen>
        <ErrorState
          title="Can't reach TrainHive"
          message={errorMessage}
          onRetry={retry}
          style={{ flex: 1 }}
        />
      </Screen>
    );
  }

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Protected guard={route === 'app'} redirectTo="/welcome">
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={route === 'onboarding'} redirectTo="/">
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      {/* Web join link: open to everyone, it forwards to the right join screen. */}
      <Stack.Screen name="join" />
      {/* Return address of "Continue with Google": reachable with or without an account. */}
      <Stack.Screen name="auth-callback" />
      {/* Privacy Notice and Terms of Use: readable without an account, from onboarding or the app. */}
      <Stack.Screen name="legal/[doc]" />
    </Stack>
  );
}

function NotConfigured() {
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return <BackendNotConfigured />;
}

export default function RootLayout() {
  const navigationTheme = useNavigationTheme();
  // The splash stays up until the bundled fonts are registered (or failed: then the system font shows).
  const fontsReady = useAppFonts();
  if (!fontsReady) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="auto" />
        {isSupabaseConfigured ? (
          <QueryClientProvider client={queryClient}>
            <SessionProvider>
              <ActiveCommunityProvider>
                <RootNavigator />
              </ActiveCommunityProvider>
            </SessionProvider>
          </QueryClientProvider>
        ) : (
          <NotConfigured />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
