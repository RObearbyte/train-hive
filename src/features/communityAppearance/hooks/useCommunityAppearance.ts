import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';

import { membershipKeys } from '@/features/community/api/keys';
import type { SetCommunityAppearanceResult } from '@/lib/database.types';
import { AppError, toAppError } from '@/lib/errors';
import { reportError } from '@/lib/logger';

import { deleteLogoFile, fetchLogoUrl, setCommunityAppearance, uploadLogo } from '../api/appearance';
import { checkLogoImage, LOGO_URL_TTL_S, newLogoPath } from '../domain/logo';

export const logoKeys = {
  url: (path: string | null) => ['communityLogo', path] as const,
};

/** A signed URL for the logo, or null when there is none. Refreshed well before it expires. */
export function useCommunityLogoUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: logoKeys.url(path ?? null),
    queryFn: () => fetchLogoUrl(path as string),
    enabled: !!path,
    staleTime: (LOGO_URL_TTL_S - 10 * 60) * 1000,
    gcTime: LOGO_URL_TTL_S * 1000 - 5 * 60 * 1000,
    retry: 1,
  });
}

/** What the image picker gave back (native: a file URI; web: a blob URL). */
export type PickedLogo = { uri: string; mimeType?: string | null; fileSize?: number | null };

export type AppearanceChange = {
  communityId: string;
  /** Absent = keep; null = default teal. */
  accent?: string | null;
  /** A new logo to upload, or null to remove the current one; absent = keep. */
  logo?: PickedLogo | null;
};

async function readBytes(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  return response.arrayBuffer();
}

/**
 * Uploads a new logo first (if any), then saves the choice with `set_community_appearance`.
 * If saving fails, the uploaded file is deleted again; after a successful save the replaced file
 * is deleted (best effort: a leftover file is only readable by members, and never shown).
 */
export function useSaveCommunityAppearance() {
  const queryClient = useQueryClient();
  return useMutation<SetCommunityAppearanceResult, AppError, AppearanceChange>({
    mutationFn: async ({ communityId, accent, logo }) => {
      const input: { accent?: string | null; logo_path?: string | null } = {};
      if (accent !== undefined) input.accent = accent;
      let uploaded: string | null = null;
      if (logo === null) input.logo_path = null;
      if (logo) {
        const bytes = await readBytes(logo.uri).catch((error: unknown) => {
          throw toAppError(error);
        });
        const check = checkLogoImage({ mimeType: logo.mimeType, fileSize: logo.fileSize }, bytes.byteLength);
        if (!check.ok) throw new AppError('validation_failed', { message: check.message, field: 'logo_path' });
        uploaded = newLogoPath(communityId, check.ext, randomUUID());
        await uploadLogo(uploaded, bytes, check.contentType);
        input.logo_path = uploaded;
      }
      try {
        return await setCommunityAppearance(communityId, input);
      } catch (error) {
        if (uploaded) {
          deleteLogoFile(uploaded).catch((cleanup: unknown) => reportError('appearance.cleanupUpload', cleanup));
        }
        throw toAppError(error);
      }
    },
    onSuccess: (result) => {
      if (result.previous_logo_path) {
        deleteLogoFile(result.previous_logo_path).catch((error: unknown) =>
          reportError('appearance.deletePrevious', error),
        );
      }
      queryClient
        .invalidateQueries({ queryKey: membershipKeys.all })
        .catch((error: unknown) => reportError('appearance.invalidate', error));
    },
  });
}
