import { authStorage } from '@/lib/authStorage';
import { getSupabase } from '@/lib/supabase';

import {
  ABOUT_YOU_SEEN_METADATA_KEY,
  ABOUT_YOU_SEEN_VALUE,
  aboutYouPromptStorageKey,
  parseSeen,
} from '../domain/prompt';

/** Whether this person already saw or skipped the first-time About-you page on this device. */
export async function readAboutYouSeen(userId: string): Promise<boolean> {
  return parseSeen(await authStorage.getItem(aboutYouPromptStorageKey(userId)));
}

export async function writeAboutYouSeen(userId: string): Promise<void> {
  await authStorage.setItem(aboutYouPromptStorageKey(userId), ABOUT_YOU_SEEN_VALUE);
}

/** Notes on the account that the page was dealt with, so no other device or later sign-in asks again. Throws on failure. */
export async function writeAboutYouSeenOnAccount(): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ data: { [ABOUT_YOU_SEEN_METADATA_KEY]: true } });
  if (error) throw error;
}
