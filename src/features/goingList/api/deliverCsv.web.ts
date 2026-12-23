/** Web: downloads the going list CSV. The object URL is revoked shortly after. */
import { AppError } from '@/lib/errors';

export async function deliverCsv(fileName: string, csv: string): Promise<'file' | 'download'> {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
    throw new AppError('unknown', { message: 'This browser cannot save files.' });
  }
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return 'download';
}
