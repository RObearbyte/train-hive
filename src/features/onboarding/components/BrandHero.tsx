import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HexMotif, Text, useTheme } from '@/ui';

/** The TrainHive mark (assets/brand/trainhive-mark.svg) without its square background. */
function BrandMark({ size }: { size: number }) {
  const { colors, brandColors } = useTheme();
  return (
    <Svg width={size} height={size * 1.1} viewBox="76 49 360 414" accessibilityElementsHidden>
      <Path d="M256 56 429 156V356L256 456 83 356V156Z" fill="none" stroke={colors.onHero} strokeWidth={14} strokeLinejoin="round" />
      <Path d="M256 150 306 179V237L256 266 206 237V179Z" fill={brandColors.communityTeal} />
      <Path d="M206 262 256 291V349L206 378 156 349V291Z" fill={brandColors.enduranceBlue} />
      <Path d="M306 262 356 291V349L306 378 256 349V291Z" fill={brandColors.emberOrange} />
    </Svg>
  );
}

/** Welcome: the navy brand block with the mark and the motto; the same in light and dark themes. */
export function BrandHero({ beside = false }: { /** Fills the left side of a wide window. */ beside?: boolean }) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        minHeight: 360,
        backgroundColor: colors.hero,
        justifyContent: beside ? 'center' : 'flex-end',
        paddingTop: insets.top + spacing.xl,
        paddingBottom: spacing.xl,
        paddingLeft: insets.left + (beside ? spacing.xxxl : spacing.xl),
        paddingRight: insets.right + spacing.xl,
        gap: spacing.md,
        overflow: 'hidden',
      }}
    >
      <HexMotif color="heroAccent" opacity={0.6} cell={26} />
      <BrandMark size={68} />
      <View accessible accessibilityRole="header" accessibilityLabel="One Pack. Stronger together.">
        <Text variant="giant" color="onHero" accessibilityRole="text">
          One Pack.
        </Text>
        <Text variant="giant" color="heroAccent" accessibilityRole="text">
          {'Stronger\ntogether.'}
        </Text>
      </View>
      <Text variant="label" color="onHeroMuted">
        TrainHive
      </Text>
    </View>
  );
}
