export interface DownloadRequest {
  blob: Blob;
  defaultFileName: string;
  mimeType: string;
}

interface SaveFilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: SaveFilePickerAcceptType[];
}

interface FileSystemWritableFileStreamLike {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
  name?: string;
  createWritable: () => Promise<FileSystemWritableFileStreamLike>;
}

interface WindowWithSaveFilePicker extends Window {
  showSaveFilePicker?: (
    options?: SaveFilePickerOptions,
  ) => Promise<FileSystemFileHandleLike>;
}

const DOWNLOAD_HISTORY_KEY = 'friday_download_history_v1';

type DownloadListener = (request: DownloadRequest) => void;

const listeners = new Set<DownloadListener>();

export function registerDownloadDialogListener(
  listener: DownloadListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function splitFileName(fileName: string): {
  baseName: string;
  extension: string;
} {
  const trimmed = fileName.trim() || 'unduhan';
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return { baseName: trimmed, extension: '' };
  }
  return {
    baseName: trimmed.slice(0, lastDot),
    extension: trimmed.slice(lastDot),
  };
}

export function sanitizeFileBaseName(raw: string): string {
  return raw
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

function readDownloadHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DOWNLOAD_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function recordDownloadedFileName(fileName: string): void {
  if (typeof window === 'undefined') return;
  const normalized = fileName.trim().toLowerCase();
  if (!normalized) return;
  try {
    const existing = readDownloadHistory();
    if (!existing.includes(normalized)) {
      const next = [...existing, normalized].slice(-500);
      window.localStorage.setItem(DOWNLOAD_HISTORY_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore localStorage quota / private-mode errors
  }
}

export function suggestDownloadFileName(defaultFileName: string): {
  suggestedFileName: string;
  baseName: string;
  extension: string;
  wasAutoNumbered: boolean;
} {
  const { baseName, extension } = splitFileName(defaultFileName);
  const cleanBase = sanitizeFileBaseName(baseName) || 'unduhan';
  const history = new Set(readDownloadHistory());

  const initialFull = `${cleanBase}${extension}`;
  if (!history.has(initialFull.toLowerCase())) {
    return {
      suggestedFileName: initialFull,
      baseName: cleanBase,
      extension,
      wasAutoNumbered: false,
    };
  }

  let counter = 1;
  while (
    history.has(`${cleanBase} (${counter})${extension}`.toLowerCase()) &&
    counter < 9999
  ) {
    counter += 1;
  }

  const numberedBase = `${cleanBase} (${counter})`;
  return {
    suggestedFileName: `${numberedBase}${extension}`,
    baseName: numberedBase,
    extension,
    wasAutoNumbered: true,
  };
}

export function supportsNativeSavePicker(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    typeof (window as WindowWithSaveFilePicker).showSaveFilePicker ===
    'function'
  );
}

function buildPickerTypes(
  extension: string,
  mimeType: string,
): SaveFilePickerAcceptType[] | undefined {
  const ext = extension.toLowerCase();
  if (!ext) return undefined;
  const cleanMime =
    mimeType.split(';')[0]?.trim() || 'application/octet-stream';
  const labelMap: Record<string, string> = {
    '.xlsx': 'Excel Workbook',
    '.csv': 'CSV Document',
    '.pdf': 'PDF Document',
    '.html': 'HTML Document',
    '.png': 'PNG Image',
    '.jpg': 'JPEG Image',
    '.jpeg': 'JPEG Image',
  };
  return [
    {
      description: labelMap[ext] ?? `${ext.slice(1).toUpperCase()} File`,
      accept: {
        [cleanMime]: [ext],
      },
    },
  ];
}

export function triggerDirectBrowserDownload(
  blob: Blob,
  fileName: string,
): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function executeFileSave(
  blob: Blob,
  finalFileName: string,
  mode: 'picker' | 'browser',
): Promise<{ status: 'saved' | 'cancelled'; savedName: string }> {
  const { baseName, extension } = splitFileName(finalFileName);
  const safeBase = sanitizeFileBaseName(baseName) || 'unduhan';
  const safeFileName = `${safeBase}${extension}`;

  if (mode === 'picker' && supportsNativeSavePicker()) {
    const pickerFn = (window as WindowWithSaveFilePicker).showSaveFilePicker!;
    try {
      const handle = await pickerFn({
        suggestedName: safeFileName,
        types: buildPickerTypes(extension, blob.type),
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      const savedName = handle.name || safeFileName;
      recordDownloadedFileName(savedName);
      if (savedName.toLowerCase() !== safeFileName.toLowerCase()) {
        recordDownloadedFileName(safeFileName);
      }
      return { status: 'saved', savedName };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled', savedName: safeFileName };
      }
      triggerDirectBrowserDownload(blob, safeFileName);
      recordDownloadedFileName(safeFileName);
      return { status: 'saved', savedName: safeFileName };
    }
  }

  triggerDirectBrowserDownload(blob, safeFileName);
  recordDownloadedFileName(safeFileName);
  return { status: 'saved', savedName: safeFileName };
}

export function dataUrlToBlob(
  dataUrl: string,
  fallbackMime = 'image/png',
): Blob {
  const [header, base64 = ''] = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);/i.exec(header ?? '');
  const mime = mimeMatch?.[1] ?? fallbackMime;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Opens the global Save/Download dialog when mounted, or falls back to direct
 * browser download in headless/unit-test environments without App mounted.
 */
export function requestFileDownload(
  content: string | Blob,
  defaultFileName: string,
  mimeType = 'application/octet-stream',
): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const resolvedMime = blob.type || mimeType;

  if (listeners.size === 0) {
    const { suggestedFileName } = suggestDownloadFileName(defaultFileName);
    triggerDirectBrowserDownload(blob, suggestedFileName);
    recordDownloadedFileName(suggestedFileName);
    return;
  }

  const req: DownloadRequest = {
    blob,
    defaultFileName,
    mimeType: resolvedMime,
  };
  for (const listener of listeners) {
    listener(req);
  }
}
