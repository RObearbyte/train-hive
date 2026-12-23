import type { GoingList, SetEventGuestResult } from '@/lib/database.types';
import { toAppError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';

export const goingListKeys = {
  all: ['going-list'] as const,
  list: (sessionId: string) => ['going-list', 'list', sessionId] as const,
  myGuest: (sessionId: string, userId: string | null) => ['going-list', 'my-guest', sessionId, userId] as const,
};

/** My +1's name for the event, or null. RLS shows a member only their own guests. */
export async function fetchMyGuest(sessionId: string, userId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('event_guests')
    .select('name')
    .eq('session_id', sessionId)
    .eq('host_user_id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data?.name ?? null;
}

/**
 * Adds or renames my +1 (`name`), or removes it (`null`). The server checks that I am going, that
 * answers are open and that a place is left. Throws AppError: `not_going`, `session_full`,
 * `rsvp_closed`, `validation_failed` (guest_name), `not_a_member`, `network_error`, ...
 */
export async function setEventGuest(sessionId: string, name: string | null): Promise<SetEventGuestResult> {
  const { data, error } = await getSupabase().rpc('set_event_guest', {
    p_session_id: sessionId,
    p_name: name,
  });
  if (error) throw toAppError(error);
  const result = data as SetEventGuestResult | null;
  if (!result || typeof result.guest_count !== 'number' || typeof result.going_count !== 'number') {
    throw toAppError(new Error('set_event_guest returned an unexpected result.'));
  }
  return result;
}

/** Organizers: who is going now, with their guests. Throws `forbidden` for anyone else. */
export async function fetchGoingList(sessionId: string): Promise<GoingList> {
  const { data, error } = await getSupabase().rpc('get_going_list', { p_session_id: sessionId });
  if (error) throw toAppError(error);
  const list = data as GoingList | null;
  if (!list || !Array.isArray(list.entries)) {
    throw toAppError(new Error('get_going_list returned an unexpected result.'));
  }
  return list;
}
