import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/community/hooks/SessionProvider';
import { trainingKeys } from '@/features/trainings/api/keys';
import type { GoingList, SetEventGuestResult } from '@/lib/database.types';
import type { AppError } from '@/lib/errors';
import { reportError } from '@/lib/logger';

import { fetchGoingList, fetchMyGuest, goingListKeys, setEventGuest } from '../api/guests';

/** My +1 for the event (name or null). Loaded only while `enabled` (I am going). */
export function useMyGuest(sessionId: string, enabled: boolean) {
  const { userId } = useSession();
  return useQuery<string | null>({
    queryKey: goingListKeys.myGuest(sessionId, userId),
    queryFn: () => fetchMyGuest(sessionId, userId as string),
    enabled: enabled && userId !== null,
  });
}

/** Save or remove my +1; refreshes the event's counts and the organizers' list. */
export function useSetEventGuest(sessionId: string) {
  const queryClient = useQueryClient();
  const { userId } = useSession();
  return useMutation<SetEventGuestResult, AppError, string | null>({
    mutationFn: (name) => setEventGuest(sessionId, name),
    onSuccess: (result) => {
      queryClient.setQueryData(goingListKeys.myGuest(sessionId, userId), result.guest_name);
    },
    onError: (error) => reportError('guest.set', error),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: goingListKeys.myGuest(sessionId, userId) });
      void queryClient.invalidateQueries({ queryKey: goingListKeys.list(sessionId) });
      void queryClient.invalidateQueries({ queryKey: trainingKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: trainingKeys.detail(sessionId) });
    },
  });
}

/** The organizers' going list. `enabled` stays false until the caller is known to be an organizer. */
export function useGoingList(sessionId: string, enabled: boolean) {
  return useQuery<GoingList>({
    queryKey: goingListKeys.list(sessionId),
    queryFn: () => fetchGoingList(sessionId),
    enabled,
    // The current answer matters (the owner wants today's list for the venue).
    staleTime: 0,
  });
}
