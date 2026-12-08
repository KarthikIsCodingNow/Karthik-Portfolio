function matchesAccept(file: File, accept?: string): boolean {
  if (!accept || !accept.trim()) return true;
  const rules = accept
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;

  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();

  return rules.some((rule) => {
    if (rule.startsWith('.')) {
      return name.endsWith(rule);
    }
    if (rule.endsWith('/*')) {
      return mime.startsWith(rule.slice(0, -1));
    }
    if (rule === 'image/jpeg' && mime === 'image/jpg') return true;
    return mime === rule;
  });
}

function extFromMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg';
  if (m.includes('pdf')) return 'pdf';
  return 'bin';
}

function normalizeClipboardFile(file: File, index: number): File {
  const mime = file.type || 'application/octet-stream';
  const ext = extFromMime(mime);
  if (file.name && /\.[a-z0-9]{2,5}$/i.test(file.name)) {
    return file;
  }
  const stamp = `${Date.now()}-${index}`;
  return new File([file], `pasted-${stamp}.${ext}`, { type: mime });
}

async function dataUrlToFile(dataUrl: string, index: number): Promise<File | null> {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mime = match[1];
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const ext = extFromMime(mime);
  return new File([bytes], `pasted-${Date.now()}-${index}.${ext}`, { type: mime });
}

export async function extractFilesFromDataTransfer(
  dt: DataTransfer | null | undefined,
  accept?: string
): Promise<File[]> {
  if (!dt) return [];
  const rawFiles: File[] = [];

  if (dt.files && dt.files.length > 0) {
    for (let i = 0; i < dt.files.length; i++) {
      rawFiles.push(normalizeClipboardFile(dt.files[i], i));
    }
  } else if (dt.items && dt.items.length > 0) {
    for (let i = 0; i < dt.items.length; i++) {
      const item = dt.items[i];
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) rawFiles.push(normalizeClipboardFile(f, i));
      }
    }
  }

  if (rawFiles.length === 0) {
    const text = dt.getData('text/plain') || '';
    if (text.startsWith('data:')) {
      const f = await dataUrlToFile(text, 0);
      if (f) rawFiles.push(f);
    }
  }

  return rawFiles.filter((f) => matchesAccept(f, accept));
}

export async function readFilesFromClipboardApi(accept?: string): Promise<File[]> {
  if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
    throw new Error('Click the upload box and press Ctrl+V / Cmd+V to paste.');
  }
  const items = await navigator.clipboard.read();
  const collected: File[] = [];
  let idx = 0;

  for (const item of items) {
    const preferredTypes = item.types.filter(
      (t) =>
        t.startsWith('image/') ||
        t === 'application/pdf'
    );
    const orderedTypes = [...preferredTypes].sort((a, b) => {
      if (a === 'image/png') return -1;
      if (b === 'image/png') return 1;
      return 0;
    });
    for (const mime of orderedTypes) {
      const blob = await item.getType(mime);
      const ext = extFromMime(mime);
      const file = new File([blob], `pasted-${Date.now()}-${idx++}.${ext}`, {
        type: mime,
      });
      if (matchesAccept(file, accept)) {
        collected.push(file);
        break;
      }
    }
  }

  return collected;
}
