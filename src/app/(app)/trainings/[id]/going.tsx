import { Redirect, useLocalSearchParams } from 'expo-router';

import { GoingListScreen } from '@/features/goingList/components/GoingListScreen';
import { isOrganizerOf } from '@/features/community/domain/sessionAccess';
import { useCurrentMembership } from '@/features/community/hooks/useCurrentMembership';
import { useTraining } from '@/features/trainings/hooks/useTrainings';
import { LoadingState, Screen } from '@/ui';

/**
 * Organizer-only going list (members going and their +1 guests) for one event. Members are sent back to the details screen. The role is the
 * one in the training's own community, not in the active one.
 */
export default function GoingListRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isOrganizer: isOrganizerHere, communities, isLoading } = useCurrentMembership();
  const training = useTraining(id);
  const session = training.data;

  if (isLoading || (!session && training.isPending)) {
    return (
      <Screen>
        <LoadingState message="Loading" style={{ flex: 1 }} />
      </Screen>
    );
  }
  const isOrganizer = session ? isOrganizerOf(communities, session.community_id) : isOrganizerHere;
  if (!isOrganizer) return <Redirect href={`/trainings/${id}`} />;
  return <GoingListScreen sessionId={id} />;
}
