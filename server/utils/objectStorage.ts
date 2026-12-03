import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';

let cachedFiles: Files | null | undefined;

export function isNeonObjectStorageConfigured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3?.trim() &&
      process.env.AWS_ACCESS_KEY_ID?.trim() &&
      process.env.AWS_SECRET_ACCESS_KEY?.trim()
  );
}

export function getNeonFilesClient(): Files | null {
  if (cachedFiles !== undefined) {
    return cachedFiles;
  }
  if (!isNeonObjectStorageConfigured()) {
    cachedFiles = null;
    return null;
  }
  const bucket = process.env.NEON_STORAGE_BUCKET?.trim() || 'uploads';
  cachedFiles = new Files({
    adapter: neon({ bucket }),
  });
  return cachedFiles;
}

export function certificateObjectKey(safeFileName: string): string {
  return `certificates/${safeFileName}`;
}
