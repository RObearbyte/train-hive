import { View } from 'react-native';

import { Avatar, Text, useTheme } from '@/ui';

import { groupParticipants } from '../domain/presentation';
import { useParticipants } from '../hooks/useTrainings';

const SHOWN = 4;
const SIZE = 34;

/**
 * Initials of the people going, on the featured card. Decoration: the count beside it is what is
 * read out, and nothing shows while loading or if the list cannot be loaded.
 */
export function GoingAvatars({ sessionId }: { sessionId: string }) {
  const { colors, spacing } = useTheme();
  const participants = useParticipants(sessionId);
  const { going } = groupParticipants(participants.data ?? []);
  if (going.length === 0) return null;
  const more = going.length - SHOWN;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.sm }}
    >
      {going.slice(0, SHOWN).map((person) => (
        <Avatar
          key={person.userId}
          name={person.displayName}
          size={SIZE}
          style={{ marginLeft: -spacing.sm, borderWidth: 2, borderColor: colors.surface }}
        />
      ))}
      {more > 0 ? (
        <Text variant="label" color="textMuted" style={{ marginLeft: spacing.xs }}>
          +{more}
        </Text>
      ) : null}
    </View>
  );
}
