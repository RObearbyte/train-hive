/**
 * Community logo rules shared with the server (20261208000100_community_appearance.sql):
 * private bucket `community-logos`, object name `<community_id>/<uuid>.<png|jpg|webp>`,
 * at most 1 MiB, PNG / JPEG / WebP.
 */
export const LOGO_BUCKET = 'community-logos';
export const LOGO_MAX_BYTES = 1024 * 1024;
/** Signed URLs live this long; the query refreshes them well before. */
export const LOGO_URL_TTL_S = 60 * 60;

const EXTENSIONS: Record<string, 'png' | 'jpg' | 'webp'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

export type PickedImage = { mimeType: string | null | undefined; fileSize: number | null | undefined };

export type LogoCheck = { ok: true; ext: 'png' | 'jpg' | 'webp'; contentType: string } | { ok: false; message: string };

/** Checks a picked image before uploading (the bucket enforces the same limits). */
export function checkLogoImage(image: PickedImage, byteLength?: number): LogoCheck {
  const type = (image.mimeType ?? '').toLowerCase();
  const ext = EXTENSIONS[type];
  if (!ext) return { ok: false, message: 'Choose a PNG, JPEG or WebP image.' };
  const size = byteLength ?? image.fileSize ?? null;
  if (size !== null && size > LOGO_MAX_BYTES) {
    return { ok: false, message: 'This image is larger than 1 MB. Choose a smaller one or crop it.' };
  }
  return { ok: true, ext, contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` };
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const LOGO_PATTERN = new RegExp(`^(${UUID})/${UUID}\\.(png|jpg|webp)$`);

/** A fresh object name for a new logo (a new name every time, so caches never show an old logo). */
export function newLogoPath(communityId: string, ext: 'png' | 'jpg' | 'webp', id: string): string {
  return `${communityId.toLowerCase()}/${id.toLowerCase()}.${ext}`;
}

/** The community folder of a logo name, or null when the name does not have the pattern. */
export function logoCommunityId(path: string): string | null {
  const match = LOGO_PATTERN.exec(path);
  return match ? match[1] : null;
}

/** Up to two initials for the placeholder: "Făget Trail Pack" -> "FT". */
export function communityInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((w) => Array.from(w)[0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}
