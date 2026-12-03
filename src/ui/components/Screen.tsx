import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';

import { useTheme } from '../theme';

export interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView. */
  scroll?: boolean;
  /** Adds horizontal/vertical padding (default true). */
  padded?: boolean;
  /** Pull-to-refresh; only applies when `scroll` is set. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Safe-area edges to respect. Defaults to all; pass fewer when a navigator header/tab bar already covers them. */
  edges?: readonly Edge[];
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
  /** A `Hero` at the top: full width, scrolls with the content, and the status bar area takes its navy. */
  hero?: ReactNode;
}

export function Screen({
  children,
  scroll = false,
  padded = true,
  onRefresh,
  refreshing = false,
  edges,
  contentContainerStyle,
  testID,
  hero,
}: ScreenProps) {
  const { colors, spacing } = useTheme();
  const padding: ViewStyle = padded ? { padding: spacing.lg, gap: spacing.lg } : {};
  const insets = useSafeAreaInsets();
  // With a hero, the top inset is a navy strip instead of safe-area padding.
  const allEdges: readonly Edge[] = edges ?? ['top', 'bottom', 'left', 'right'];
  const heroTop = hero !== undefined && allEdges.includes('top');
  const safeEdges = hero === undefined ? edges : allEdges.filter((edge) => edge !== 'top');

  const refreshControl = onRefresh ? (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.primary}
      colors={[colors.primary]}
    />
  ) : undefined;

  return (
    <SafeAreaView testID={testID} edges={safeEdges} style={[styles.flex, { backgroundColor: colors.background }]}>
      {heroTop ? <View style={{ height: insets.top, backgroundColor: colors.hero }} /> : null}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={hero === undefined ? [styles.grow, padding, contentContainerStyle] : styles.grow}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {hero === undefined ? (
            children
          ) : (
            <>
              {hero}
              <View style={[styles.grow, padding, contentContainerStyle]}>{children}</View>
            </>
          )}
        </ScrollView>
      ) : (
        <>
          {hero}
          <View style={[styles.flex, padding, contentContainerStyle]}>{children}</View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
});
