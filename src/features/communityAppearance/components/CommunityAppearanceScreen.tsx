import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useCurrentMembership } from '@/features/community/hooks/useCurrentMembership';
import type { Community } from '@/lib/database.types';
import { userMessage, type AppError } from '@/lib/errors';
import { reportError } from '@/lib/logger';
import {
  ACCENT_TOKENS,
  AccentProvider,
  Banner,
  Button,
  COMMUNITY_ACCENTS,
  DEFAULT_ACCENT,
  ErrorState,
  Hero,
  Icon,
  LoadingState,
  ProgressBar,
  Screen,
  Text,
  isCommunityAccent,
  useTheme,
  type CommunityAccent,
} from '@/ui';

import { checkLogoImage } from '../domain/logo';
import { useSaveCommunityAppearance, type PickedLogo } from '../hooks/useCommunityAppearance';
import { CommunityLogo } from './CommunityLogo';

function goBack(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) router.back();
  else router.replace('/community' as Href);
}

/** Organizers: the community logo (seen by every member) and the accent colour. The server checks the role again. */
export function CommunityAppearanceScreen() {
  const router = useRouter();
  const current = useCurrentMembership();
  const { community, isOrganizer } = current;

  if (community && !isOrganizer) return <Redirect href={'/community' as Href} />;
  if (!community) {
    return (
      <Screen hero={<Hero title="Logo and colour" onBack={() => goBack(router)} />}>
        {current.error ? (
          <ErrorState
            message={userMessage(current.error.code, current.error.field)}
            onRetry={() => {
              current.refetch().catch((error: unknown) => reportError('appearance.retry', error));
            }}
            style={{ flex: 1 }}
          />
        ) : (
          <LoadingState message="Loading your community" style={{ flex: 1 }} />
        )}
      </Screen>
    );
  }
  return <AppearanceForm key={community.id} community={community} />;
}

export function appearanceErrorMessage(error: AppError): string {
  if (error.code === 'validation_failed' && error.field === 'logo_path') {
    return 'The logo could not be saved. Choose a PNG, JPEG or WebP image of up to 1 MB and try again.';
  }
  if (error.code === 'validation_failed' && error.field === 'accent') {
    return 'This colour is not available. Update the app and try again.';
  }
  return userMessage(error.code, error.field);
}

function AppearanceForm({ community }: { community: Community }) {
  const router = useRouter();
  const { spacing } = useTheme();
  const save = useSaveCommunityAppearance();
  const stored: CommunityAccent = isCommunityAccent(community.accent) ? community.accent : DEFAULT_ACCENT;
  const [accent, setAccent] = useState<CommunityAccent>(stored);
  // undefined = keep the current logo; null = remove it; a picked image = replace it.
  const [logo, setLogo] = useState<PickedLogo | null | undefined>(undefined);
  const [pickError, setPickError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const changed = accent !== stored || logo !== undefined;
  const busy = save.isPending;

  const pick = async () => {
    setPickError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const check = checkLogoImage({ mimeType: asset.mimeType ?? asset.file?.type, fileSize: asset.fileSize ?? asset.file?.size });
      if (!check.ok) {
        setPickError(check.message);
        return;
      }
      setSaved(false);
      setLogo({ uri: asset.uri, mimeType: asset.mimeType ?? asset.file?.type, fileSize: asset.fileSize ?? asset.file?.size });
    } catch (error) {
      reportError('appearance.pick', error);
      setPickError('The image could not be opened. Try another one.');
    }
  };

  const submit = () => {
    if (busy || !changed) return;
    setSaved(false);
    save.mutate(
      {
        communityId: community.id,
        ...(accent !== stored ? { accent: accent === DEFAULT_ACCENT ? null : accent } : {}),
        ...(logo !== undefined ? { logo } : {}),
      },
      {
        onSuccess: () => {
          setLogo(undefined);
          setSaved(true);
        },
      },
    );
  };

  const previewPath = logo === undefined ? community.logo_path : null;

  return (
    <Screen scroll hero={<Hero title="Logo and colour" subtitle={community.name} onBack={() => goBack(router)} />}>
      <View style={{ gap: spacing.xl }}>
        <Text color="textMuted">
          Every member of {community.name} sees the logo (Home and Community tab) and the colour of buttons and
          highlights. Only organizers can change them.
        </Text>

        <View style={{ gap: spacing.md }}>
          <Text variant="heading">Logo</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
            {logo ? (
              <PickedPreview uri={logo.uri} />
            ) : (
              <CommunityLogo name={community.name} logoPath={previewPath} size={96} />
            )}
            <View style={{ flex: 1, gap: spacing.sm }}>
              <Button label={community.logo_path || logo ? 'Choose another image' : 'Choose an image'} icon="edit" variant="secondary" onPress={() => void pick()} disabled={busy} />
              {(community.logo_path && logo !== null) || logo ? (
                <Button label="Remove the logo" variant="ghost" onPress={() => { setSaved(false); setLogo(logo ? undefined : null); }} disabled={busy} />
              ) : null}
            </View>
          </View>
          <Text variant="caption" color="textMuted">
            A square image works best. PNG, JPEG or WebP, up to 1 MB. Do not use photos of people.
          </Text>
          {logo === null ? <Banner tone="info" message="The logo will be removed when you save." /> : null}
          {pickError ? <Banner tone="error" message={pickError} /> : null}
        </View>

        <View style={{ gap: spacing.md }}>
          <Text variant="heading">Colour</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Accent colour" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {COMMUNITY_ACCENTS.map((key) => (
              <AccentChoice key={key} accent={key} selected={accent === key} onPress={() => { setSaved(false); setAccent(key); }} />
            ))}
          </View>
          <Text variant="caption" color="textMuted">Preview</Text>
          <AccentProvider accent={accent}>
            <AccentPreview />
          </AccentProvider>
          <Text variant="caption" color="textMuted">
            Every colour keeps text readable in light and dark mode. Event status and race tier colours do not change.
          </Text>
        </View>

        {save.error ? <Banner tone="error" message={appearanceErrorMessage(save.error)} /> : null}
        {saved ? <Banner tone="success" message="Saved. Every member sees the new look the next time their app refreshes." /> : null}

        <Button label="Save" onPress={submit} loading={busy} disabled={!changed} fullWidth />
      </View>
    </Screen>
  );
}

function PickedPreview({ uri }: { uri: string }) {
  const { radii } = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="New logo preview" style={{ width: 96, height: 96, borderRadius: radii.xl, overflow: 'hidden' }}>
      <Image source={{ uri }} style={{ width: 96, height: 96 }} contentFit="cover" />
    </View>
  );
}

function AccentChoice({ accent, selected, onPress }: { accent: CommunityAccent; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { colors, radii, spacing, minTouchTarget, scheme } = theme;
  const tokens = ACCENT_TOKENS[accent][scheme];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={ACCENT_TOKENS[accent].label}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        minHeight: minTouchTarget,
        paddingLeft: spacing.xs,
        paddingRight: spacing.md,
        borderRadius: radii.pill,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? colors.text : colors.borderStrong,
        backgroundColor: pressed ? colors.background : colors.surface,
      })}
    >
      <View style={{ width: 32, height: 32, borderRadius: radii.pill, backgroundColor: tokens.primary, alignItems: 'center', justifyContent: 'center' }}>
        {selected ? <Icon name="check" size={16} color={tokens.onPrimary} /> : null}
      </View>
      <Text variant="label">{ACCENT_TOKENS[accent].label}</Text>
    </Pressable>
  );
}

function AccentPreview() {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surfaceRaised }}>
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        <Button label="I'm going" icon="check" size="sm" onPress={() => undefined} />
        <Button label="Details" size="sm" variant="secondary" onPress={() => undefined} />
      </View>
      <ProgressBar value={7} target={10} minimum={5} />
    </View>
  );
}
