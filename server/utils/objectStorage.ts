import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

let cachedS3: S3Client | null | undefined;

export function isNeonObjectStorageConfigured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3?.trim() &&
      process.env.AWS_ACCESS_KEY_ID?.trim() &&
      process.env.AWS_SECRET_ACCESS_KEY?.trim()
  );
}

function getBucketName(): string {
  return (
    process.env.NEON_STORAGE_BUCKET?.trim() ||
    process.env.AWS_S3_BUCKET?.trim() ||
    'uploads'
  );
}

function getS3Client(): S3Client | null {
  if (cachedS3 !== undefined) {
    return cachedS3;
  }
  if (!isNeonObjectStorageConfigured()) {
    cachedS3 = null;
    return null;
  }
  cachedS3 = new S3Client({
    endpoint: process.env.AWS_ENDPOINT_URL_S3!.trim(),
    region:
      process.env.AWS_REGION?.trim() ||
      process.env.NEON_STORAGE_REGION?.trim() ||
      'us-east-1',
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!.trim(),
    },
    forcePathStyle: true, // Required for Neon Object Storage
  });
  return cachedS3;
}

export type StorageFolder = 'certificates' | 'projects' | 'logos' | 'site';

export function storedObjectKey(folder: StorageFolder, safeFileName: string): string {
  return `${folder}/${safeFileName}`;
}

export function certificateObjectKey(safeFileName: string): string {
  return storedObjectKey('certificates', safeFileName);
}

export async function uploadStoredObject(
  folder: StorageFolder,
  safeFileName: string,
  buffer: Buffer,
  contentType: string
): Promise<boolean> {
  const s3 = getS3Client();
  if (!s3) return false;
  await s3.send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: storedObjectKey(folder, safeFileName),
      Body: buffer,
      ContentType: contentType,
    })
  );
  return true;
}

export async function downloadStoredObject(
  folder: StorageFolder,
  safeFileName: string
): Promise<Buffer | null> {
  const s3 = getS3Client();
  if (!s3) return null;
  const res = await s3.send(
    new GetObjectCommand({
      Bucket: getBucketName(),
      Key: storedObjectKey(folder, safeFileName),
    })
  );
  if (!res.Body) return null;
  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}

export async function deleteStoredObject(
  folder: StorageFolder,
  safeFileName: string
): Promise<void> {
  const s3 = getS3Client();
  if (!s3) return;
  await s3.send(
    new DeleteObjectCommand({
      Bucket: getBucketName(),
      Key: storedObjectKey(folder, safeFileName),
    })
  );
}

export async function uploadCertificateObject(
  safeFileName: string,
  buffer: Buffer,
  contentType: string
): Promise<boolean> {
  return uploadStoredObject('certificates', safeFileName, buffer, contentType);
}

export async function downloadCertificateObject(
  safeFileName: string
): Promise<Buffer | null> {
  return downloadStoredObject('certificates', safeFileName);
}

export async function deleteCertificateObject(
  safeFileName: string
): Promise<void> {
  return deleteStoredObject('certificates', safeFileName);
}
