import crypto from 'node:crypto';
import path from 'node:path';

export interface ValidatedUpload {
  safeFilename: string;
  mimeType: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp' | 'image/svg+xml';
  ext: 'pdf' | 'png' | 'jpg' | 'webp' | 'svg';
  sizeBytes: number;
}

const SAFE_FILENAME_RE = /^[a-f0-9-]{36}\.(pdf|png|jpg|webp|svg)$/;

function detectMagicType(
  buffer: Buffer
): { ext: 'pdf' | 'png' | 'jpg' | 'webp'; mime: ValidatedUpload['mimeType'] } | null {
  if (buffer.length < 12) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { ext: 'pdf', mime: 'application/pdf' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

export function validateUploadedFile(
  file: Express.Multer.File,
  maxBytes: number,
  allowedFormats: ReadonlyArray<'pdf' | 'png' | 'jpg' | 'webp'> = [
    'pdf',
    'png',
    'jpg',
    'webp',
  ]
): ValidatedUpload {
  if (!file.buffer || file.buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (file.buffer.length > maxBytes) {
    throw new Error('Uploaded file exceeds maximum allowed size of 4 MB.');
  }

  const originalExt = path.extname(file.originalname || '').toLowerCase();
  const allowedExtStrings = new Set(
    allowedFormats.flatMap((fmt) =>
      fmt === 'jpg' ? ['.jpg', '.jpeg'] : [`.${fmt}`]
    )
  );
  if (!allowedExtStrings.has(originalExt)) {
    throw new Error(
      `Unsupported file extension. Allowed: ${allowedFormats.map((f) => f.toUpperCase()).join(', ')}.`
    );
  }

  const detected = detectMagicType(file.buffer);
  if (!detected || !allowedFormats.includes(detected.ext)) {
    throw new Error(
      `File signature does not match an allowed ${allowedFormats.map((f) => f.toUpperCase()).join('/')} format.`
    );
  }

  // For PDFs require .pdf extension; for images accept any allowed image extension when magic bytes are valid
  const normalizedOrigExt = originalExt === '.jpeg' ? '.jpg' : originalExt;
  if (detected.ext === 'pdf' && normalizedOrigExt !== '.pdf') {
    throw new Error('File extension does not match PDF file contents.');
  }
  if (detected.ext !== 'pdf' && normalizedOrigExt === '.pdf') {
    throw new Error('File extension does not match file contents.');
  }

  const allowedDeclaredMimes = new Set([
    'application/pdf',
    'image/png',
    'image/x-png',
    'image/jpeg',
    'image/pjpeg',
    'image/jpg',
    'image/webp',
    'application/octet-stream',
  ]);
  if (file.mimetype && !allowedDeclaredMimes.has(file.mimetype.toLowerCase())) {
    throw new Error('Unsupported MIME type.');
  }

  const safeFilename = `${crypto.randomUUID()}.${detected.ext}`;
  return {
    safeFilename,
    mimeType: detected.mime,
    ext: detected.ext,
    sizeBytes: file.buffer.length,
  };
}

export function resolveSafeUploadPath(
  uploadDir: string,
  requestedFilename: string
): string | null {
  const baseName = path.basename(requestedFilename);
  if (baseName !== requestedFilename || !SAFE_FILENAME_RE.test(baseName)) {
    return null;
  }
  const baseDir = path.resolve(uploadDir);
  const target = path.resolve(baseDir, baseName);
  if (!target.startsWith(baseDir + path.sep)) {
    return null;
  }
  return target;
}

export function mimeFromSafeFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.pdf':
      return 'application/pdf';
    case '.png':
      return 'image/png';
    case '.jpg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.svg':
      return 'image/svg+xml';
    default:
      return 'application/octet-stream';
  }
}
