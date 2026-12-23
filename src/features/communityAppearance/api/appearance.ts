import type { CommunityAppearanceInput, SetCommunityAppearanceResult } from '@/lib/database.types';
import { toAppError } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';

import { LOGO_BUCKET, LOGO_URL_TTL_S } from '../domain/logo';

/** A short-lived URL for a logo (the bucket is private; members may read their community's files). */
export async function fetchLogoUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from(LOGO_BUCKET).createSignedUrl(path, LOGO_URL_TTL_S);
  if (error) throw toAppError(error);
  return data.signedUrl;
}

/** Uploads a new logo file (organizers only, checked by the storage policies). Never overwrites. */
export async function uploadLogo(path: string, bytes: ArrayBuffer, contentType: string): Promise<void> {
  const { error } = await getSupabase()
    .storage.from(LOGO_BUCKET)
    .upload(path, bytes, { contentType, upsert: false, cacheControl: '3600' });
  if (error) throw toAppError(error);
}

/** Deletes a logo file. Used for the replaced logo and for an upload that was never saved. */
export async function deleteLogoFile(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from(LOGO_BUCKET).remove([path]);
  if (error) throw toAppError(error);
}

/** Organizers: accent and / or logo (absent = keep, null = clear). */
export async function setCommunityAppearance(
  communityId: string,
  input: CommunityAppearanceInput,
): Promise<SetCommunityAppearanceResult> {
  const { data, error } = await getSupabase().rpc('set_community_appearance', {
    p_community_id: communityId,
    p_input: input,
  });
  if (error) throw toAppError(error);
  return data as unknown as SetCommunityAppearanceResult;
}
