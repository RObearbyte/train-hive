import { useState } from 'react';
import { View } from 'react-native';

import { canChangeRsvp } from '@/features/rsvp/domain/rsvp';
import type { RsvpResponse, TrainingSession } from '@/lib/database.types';
import { userMessage } from '@/lib/errors';
import { Banner, Button, Card, Text, TextField, useTheme } from '@/ui';

import { cleanGuestName, GUEST_NAME_MAX, guestNameError } from '../domain/goingList';
import { useMyGuest, useSetEventGuest } from '../hooks/useGuests';
import { GuestBadge } from './GuestBadge';

export interface MyGuestControlProps {
  session: Pick<
    TrainingSession,
    'id' | 'status' | 'rsvp_deadline' | 'going_count' | 'guest_count' | 'max_participants' | 'event_kind'
  >;
  myResponse: RsvpResponse;
  /** Display only: the server decides. */
  now: Date;
}

/**
 * "Bring a +1" under my answer, while I am going: one guest per member and event, with their name.
 * Organizers see the name in the going list (which they may share with the venue); other members
 * do not. The guest takes a place when the event has a maximum.
 */
export function MyGuestControl({ session, myResponse, now }: MyGuestControlProps) {
  const { spacing } = useTheme();
  const going = myResponse === 'going';
  const guest = useMyGuest(session.id, going);
  const save = useSetEventGuest(session.id);
  const [draft, setDraft] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  if (!going) return null;
  const open = canChangeRsvp(session, now).allowed;
  const name = guest.data ?? null;

  if (guest.isError && !name) {
    return (
      <Banner
        tone="warning"
        message="We could not load your +1."
        action={{ label: 'Try again', onPress: () => void guest.refetch() }}
      />
    );
  }
  if (guest.isPending) return null;

  const noPlace =
    name === null &&
    session.max_participants !== null &&
    session.going_count + session.guest_count >= session.max_participants;

  const saveError = save.error ? userMessage(save.error.code, save.error.field) : null;

  if (draft !== null) {
    const fieldError = touched ? guestNameError(draft) : null;
    const submit = () => {
      setTouched(true);
      if (guestNameError(draft)) return;
      save.mutate(cleanGuestName(draft), {
        onSuccess: () => {
          setDraft(null);
          setTouched(false);
        },
      });
    };
    return (
      <Card style={{ gap: spacing.sm }}>
        <TextField
          label="Your guest's name"
          value={draft}
          onChangeText={setDraft}
          onBlur={() => setTouched(true)}
          error={fieldError ?? undefined}
          helper="Organizers see this name and may share the going list with the venue. Let your guest know."
          maxLength={GUEST_NAME_MAX + 20}
          autoCapitalize="words"
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={submit}
          autoFocus
        />
        {saveError ? <Banner tone="error" title="Your +1 was not saved" message={saveError} /> : null}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label="Cancel"
              variant="secondary"
              onPress={() => {
                save.reset();
                setDraft(null);
                setTouched(false);
              }}
              fullWidth
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Save" icon="check" loading={save.isPending} onPress={submit} fullWidth />
          </View>
        </View>
      </Card>
    );
  }

  if (name !== null) {
    return (
      <Card style={{ gap: spacing.sm }} testID="my-guest">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <GuestBadge />
          <Text variant="body" style={{ flex: 1 }}>
            {name}
          </Text>
        </View>
        <Text variant="caption" color="textMuted">
          Your +1 takes a place and leaves with you if you stop going.
        </Text>
        {saveError ? <Banner tone="error" title="Your +1 was not removed" message={saveError} /> : null}
        {open ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                label="Change name"
                variant="secondary"
                icon="edit"
                onPress={() => {
                  save.reset();
                  setDraft(name);
                }}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Remove +1"
                variant="secondary"
                icon="trash"
                loading={save.isPending}
                onPress={() => save.mutate(null)}
                fullWidth
              />
            </View>
          </View>
        ) : null}
      </Card>
    );
  }

  if (!open) return null;
  return (
    <View style={{ gap: spacing.xs }}>
      <Button
        label="Bring a +1"
        variant="secondary"
        icon="plus"
        disabled={noPlace}
        onPress={() => {
          save.reset();
          setDraft('');
        }}
        fullWidth
      />
      {noPlace ? (
        <Text variant="caption" color="textMuted">
          No place is left for a guest.
        </Text>
      ) : null}
    </View>
  );
}
