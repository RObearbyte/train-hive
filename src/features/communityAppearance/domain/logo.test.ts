import { describe, expect, it } from 'vitest';

import { checkLogoImage, communityInitials, LOGO_MAX_BYTES, logoCommunityId, newLogoPath } from './logo';

const C = '0f8fad5b-d9cb-469f-a165-70867728950e';
const F = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

describe('community logo', () => {
  it('accepts PNG, JPEG and WebP up to 1 MB', () => {
    expect(checkLogoImage({ mimeType: 'image/png', fileSize: 1000 })).toEqual({ ok: true, ext: 'png', contentType: 'image/png' });
    expect(checkLogoImage({ mimeType: 'image/jpeg', fileSize: LOGO_MAX_BYTES })).toMatchObject({ ok: true, ext: 'jpg' });
    expect(checkLogoImage({ mimeType: 'image/webp', fileSize: null })).toMatchObject({ ok: true, ext: 'webp' });
    expect(checkLogoImage({ mimeType: 'image/png', fileSize: LOGO_MAX_BYTES + 1 }).ok).toBe(false);
    expect(checkLogoImage({ mimeType: 'image/png', fileSize: 10 }, LOGO_MAX_BYTES + 1).ok).toBe(false);
    expect(checkLogoImage({ mimeType: 'image/gif', fileSize: 10 }).ok).toBe(false);
    expect(checkLogoImage({ mimeType: 'image/svg+xml', fileSize: 10 }).ok).toBe(false);
    expect(checkLogoImage({ mimeType: null, fileSize: 10 }).ok).toBe(false);
  });
  it('builds names with the server pattern', () => {
    const path = newLogoPath(C, 'png', F);
    expect(path).toBe(`${C}/${F}.png`);
    expect(logoCommunityId(path)).toBe(C);
    expect(logoCommunityId(`${C}/logo.png`)).toBeNull();
    expect(logoCommunityId(`../${C}/${F}.png`)).toBeNull();
    expect(logoCommunityId(`${C}/${F}.gif`)).toBeNull();
  });
  it('initials for the placeholder', () => {
    expect(communityInitials('Făget Trail Pack')).toBe('FT');
    expect(communityInitials('runners')).toBe('R');
    expect(communityInitials('  ')).toBe('?');
  });
});
