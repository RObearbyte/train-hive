import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, type TextVariant } from '../theme';
import { HexMotif } from './HexMotif';
import { Icon } from './Icon';
import { Text } from './Text';

export interface HeroProps {
  title?: string;
  titleVariant?: Extract<TextVariant, 'giant' | 'display' | 'title'>;
  /** Small line above the title. */
  overline?: string;
  subtitle?: string;
  /** Shows a "Back" control at the top. */
  onBack?: () => void;
  backDisabled?: boolean;
  /** Replaces the overline and title (Home: the community switcher). */
  heading?: ReactNode;
  /** Controls beside the title (bell, "New event"). */
  right?: ReactNode;
  /** Anything above the title, e.g. a tag or the brand mark. */
  above?: ReactNode;
  /** Anything below the title, e.g. a row of numbers. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * The navy block with the hexagon lattice at the top of a screen; the same in light and dark themes.
 * Pass it to `Screen`'s `hero` prop, which keeps it full width and colours the area behind the status bar.
 */
export function Hero({
  title,
  titleVariant = 'title',
  overline,
  subtitle,
  onBack,
  backDisabled = false,
  heading,
  right,
  above,
  children,
  style,
}: HeroProps) {
  const { colors, spacing, minTouchTarget } = useTheme();

  // Light status bar icons on navy, only while this screen is the one shown.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('auto');
    }, []),
  );

  return (
    <View
      style={[
        {
          backgroundColor: colors.hero,
          paddingHorizontal: spacing.lg,
          paddingTop: onBack ? spacing.xs : spacing.lg,
          paddingBottom: spacing.lg,
          gap: spacing.sm,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <HexMotif color="heroAccent" opacity={0.55} cell={24} />
      {onBack ? (
        <Pressable
          onPress={backDisabled ? undefined : onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          accessibilityState={{ disabled: backDisabled }}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'flex-start',
            gap: spacing.xs,
            minHeight: minTouchTarget,
            minWidth: minTouchTarget,
            opacity: backDisabled ? 0.45 : pressed ? 0.7 : 1,
          })}
        >
          <Icon name="chevron-left" size={20} color="onHero" />
          <Text variant="label" color="onHero">
            Back
          </Text>
        </Pressable>
      ) : null}
      {above}
      {title || heading || overline || right ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: spacing.xxs }}>
            {heading ?? null}
            {overline ? (
              <Text variant="overline" color="onHeroMuted">
                {overline}
              </Text>
            ) : null}
            {title ? (
              <Text variant={titleVariant} color="onHero" accessibilityRole="header">
                {title}
              </Text>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
      {subtitle ? (
        <Text color="onHeroMuted">{subtitle}</Text>
      ) : null}
      {children}
    </View>
  );
}
