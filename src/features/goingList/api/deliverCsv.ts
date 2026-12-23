/**
 * Native: writes the going list CSV to the cache directory and opens the share sheet (email it to
 * the venue, save it to Files or Drive). Older going-list files are deleted first, so at most one
 * stays on the phone. The web version is `deliverCsv.web.ts`. The content is never logged.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { AppError } from '@/lib/errors';
import { reportError } from '@/lib/logger';

const CSV_MIME_TYPE = 'text/csv';

function removeOldLists(): void {
  for (const entry of Paths.cache.list()) {
    if (entry instanceof File && /^going(-[a-z0-9-]+)?\.csv$/.test(entry.name)) {
      try {
        entry.delete();
      } catch (error) {
        reportError('goingList.cleanup', error);
      }
    }
  }
}

export async function deliverCsv(fileName: string, csv: string): Promise<'file' | 'download'> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new AppError('unknown', { message: 'Sharing files is not available on this device. Use Share instead.' });
  }
  removeOldLists();
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(csv);
  await Sharing.shareAsync(file.uri, { mimeType: CSV_MIME_TYPE, UTI: 'public.comma-separated-values-text', dialogTitle: 'Going list' });
  return 'file';
}
