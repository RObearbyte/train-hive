import { Image } from 'expo-image';
import { View } from 'react-native';

import { Text, useTheme } from '@/ui';

import { communityInitials } from '../domain/logo';
import { useCommunityLogoUrl } from '../hooks/useCommunityAppearance';

export interface CommunityLogoProps {
  name: string;
  logoPath: string | null | undefined;
  size?: number;
  /** On the navy hero the placeholder uses hero colours. */
  onHero?: boolean;
}

/** The community's logo (rounded square), or its initials while there is none or it cannot load. */
export function CommunityLogo({ name, logoPath, size = 48, onHero = false }: CommunityLogoProps) {
  const { colors, radii } = useTheme();
  const url = useCommunityLogoUrl(logoPath);
  const radius = Math.round(size * 0.22) || radii.md;
  const frame = {
    width: size,
    height: size,
    borderRadius: radius,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: onHero ? colors.onHero : colors.primarySoft,
  };
  if (url.data) {
    return (
      <View style={frame} accessible accessibilityRole="image" accessibilityLabel={`${name} logo`}>
        <Image
          source={{ uri: url.data }}
          style={{ width: size, height: size }}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={logoPath ?? undefined}
        />
      </View>
    );
  }
  return (
    <View style={frame} accessible accessibilityRole="image" accessibilityLabel={`${name}, no logo`}>
      <Text
        variant={size >= 64 ? 'title' : 'label'}
        color={onHero ? 'hero' : 'onPrimarySoft'}
        style={{ fontSize: Math.round(size * 0.4), lineHeight: Math.round(size * 0.48) }}
      >
        {communityInitials(name)}
      </Text>
    </View>
  );
}
