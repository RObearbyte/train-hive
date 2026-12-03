import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { Screen } from '@/ui';

/** Scrolling screen that keeps its content (and the submit button) above the keyboard. */
export function KeyboardScreen({ children, hero }: { children: ReactNode; hero?: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
    >
      <Screen scroll hero={hero}>
        {children}
      </Screen>
    </KeyboardAvoidingView>
  );
}
