import { Download, FolderOpen } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  executeFileSave,
  registerDownloadDialogListener,
  sanitizeFileBaseName,
  suggestDownloadFileName,
  supportsNativeSavePicker,
  type DownloadRequest,
} from '../lib/fileDownload';
import { Alert } from './Alert';
import { Button } from './Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './Dialog';

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function GlobalDownloadDialog() {
  const [request, setRequest] = useState<DownloadRequest | null>(null);
  const [baseNameInput, setBaseNameInput] = useState('');
  const [extension, setExtension] = useState('');
  const [wasAutoNumbered, setWasAutoNumbered] = useState(false);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const canUseSavePicker = supportsNativeSavePicker();

  useEffect(() => {
    return registerDownloadDialogListener((nextReq) => {
      const suggestion = suggestDownloadFileName(nextReq.defaultFileName);
      setRequest(nextReq);
      setBaseNameInput(suggestion.baseName);
      setExtension(suggestion.extension);
      setWasAutoNumbered(suggestion.wasAutoNumbered);
      setValidationError(null);
      setSaving(false);
    });
  }, []);

  const cleanBase = sanitizeFileBaseName(baseNameInput);
  const previewFileName = `${cleanBase || 'unduhan'}${extension}`;

  async function handleSave(mode: 'picker' | 'browser') {
    if (!request) return;
    if (!cleanBase) {
      setValidationError('Nama file tidak boleh kosong.');
      return;
    }

    setValidationError(null);
    setSaving(true);
    try {
      const result = await executeFileSave(
        request.blob,
        `${cleanBase}${extension}`,
        mode,
      );
      if (result.status === 'saved') {
        setRequest(null);
        toast.success('File Berhasil Disimpan', {
          description: result.savedName,
        });
      }
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void handleSave(canUseSavePicker ? 'picker' : 'browser');
  }

  return (
    <Dialog
      open={request !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) {
          setRequest(null);
        }
      }}
    >
      <DialogContent
        overlayClassName="z-[70]"
        className="ds-download-modal"
        showCloseButton={!saving}
        data-testid="global-download-dialog"
      >
        <DialogHeader>
          <DialogTitle>Simpan File Unduhan</DialogTitle>
          <DialogDescription>
            Atur nama file dan pilih lokasi penyimpanan sebelum mengunduh (
            {request ? formatByteSize(request.blob.size) : '0 B'}).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="ds-download-modal__form">
          <div className="ds-download-modal__field">
            <label
              htmlFor="global-download-filename"
              className="ds-download-modal__label"
            >
              Nama File
            </label>
            <div className="ds-download-modal__input-group">
              <input
                id="global-download-filename"
                type="text"
                className="ds-input ds-download-modal__input"
                value={baseNameInput}
                onChange={(e) => {
                  setBaseNameInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Masukkan nama file"
                autoFocus
                autoComplete="off"
                disabled={saving}
              />
              {extension ? (
                <span className="ds-download-modal__ext">{extension}</span>
              ) : null}
            </div>
            <span className="ds-download-modal__preview">
              Nama akhir: <strong>{previewFileName}</strong>
            </span>
          </div>

          {wasAutoNumbered ? (
            <Alert tone="info">
              Nama file otomatis diberi akhiran angka karena nama sebelumnya
              sudah pernah diunduh di perangkat ini.
            </Alert>
          ) : null}

          {validationError ? (
            <Alert tone="danger">{validationError}</Alert>
          ) : null}

          <div className="ds-download-modal__location">
            <span className="ds-download-modal__label">Lokasi Penyimpanan</span>
            <p className="ds-download-modal__hint">
              {canUseSavePicker
                ? 'Klik "Pilih Lokasi & Simpan" untuk membuka jendela Save As Windows dan menentukan folder penyimpanan secara bebas.'
                : 'Browser ini tidak mendukung pemilihan folder langsung; file akan disimpan ke folder Downloads default browser.'}
            </p>
          </div>

          <DialogFooter className="pt-2 border-t border-border">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => setRequest(null)}
            >
              Batal
            </Button>
            {canUseSavePicker ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving || !cleanBase}
                onClick={() => void handleSave('browser')}
              >
                <Download size={15} strokeWidth={2} aria-hidden="true" />
                <span>Unduh ke Downloads</span>
              </Button>
            ) : null}
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={saving || !cleanBase}
            >
              {canUseSavePicker ? (
                <>
                  <FolderOpen size={15} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {saving ? 'Menyimpan...' : 'Pilih Lokasi & Simpan'}
                  </span>
                </>
              ) : (
                <>
                  <Download size={15} strokeWidth={2} aria-hidden="true" />
                  <span>{saving ? 'Mengunduh...' : 'Unduh File'}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
