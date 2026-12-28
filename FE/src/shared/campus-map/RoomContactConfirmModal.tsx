import {
  ArrowRight,
  CheckCircle2,
  DoorOpen,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Input,
} from '../ui';
import type { BookableRoom } from './campusBuildings';

export interface RoomContactProof {
  file: File;
  note: string;
}

export interface RoomContactConfirmModalProps {
  room: BookableRoom | null;
  onCancel: () => void;
  onConfirm: (room: BookableRoom, proof: RoomContactProof) => void;
}

const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RoomContactConfirmModal({
  room,
  onCancel,
  onConfirm,
}: RoomContactConfirmModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);

  function resetForm() {
    setSelectedFile(null);
    setNote('');
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleClose() {
    resetForm();
    onCancel();
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      setFileError(
        'Format file harus berupa gambar (JPG, PNG, WEBP) atau dokumen PDF.',
      );
      setSelectedFile(null);
      return;
    }

    if (file.size > MAX_PROOF_SIZE_BYTES) {
      setFileError('Ukuran file maksimal 5 MB.');
      setSelectedFile(null);
      return;
    }

    setFileError(null);
    setSelectedFile(file);
  }

  function handleClearFile() {
    setSelectedFile(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleSubmit() {
    if (!room || !selectedFile) return;
    const payload: RoomContactProof = {
      file: selectedFile,
      note: note.trim(),
    };
    resetForm();
    onConfirm(room, payload);
  }

  return (
    <AlertDialog
      open={room !== null}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <AlertDialogContent className="rmb-contact-dialog">
        <div className="rmb-contact-dialog__top-row">
          <AlertDialogHeader className="rmb-contact-dialog__header">
            <AlertDialogTitle className="rmb-contact-dialog__title">
              Konfirmasi penanggung jawab
            </AlertDialogTitle>
            <AlertDialogDescription className="rmb-contact-dialog__desc">
              Hubungi penanggung jawab ruangan dan unggah bukti persetujuan
              sebelum melanjutkan peminjaman.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <button
            type="button"
            className="rmb-contact-dialog__close-btn"
            aria-label="Tutup dialog"
            onClick={handleClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {room && (
          <div className="rmb-contact-dialog__room-card">
            <div
              className="rmb-contact-dialog__room-icon"
              aria-hidden="true"
            >
              <DoorOpen size={18} />
            </div>
            <div className="rmb-contact-dialog__room-meta">
              <span className="rmb-contact-dialog__room-eyebrow">
                Ruangan yang diajukan
              </span>
              <span className="rmb-contact-dialog__room-name">{room.name}</span>
              <span className="rmb-contact-dialog__room-code">{room.code}</span>
            </div>
          </div>
        )}

        <div className="rmb-contact-dialog__body">
          <div className="rmb-contact-dialog__field">
            <label
              htmlFor="rmb-contact-proof-file"
              className="rmb-contact-dialog__label"
            >
              Bukti Konfirmasi Penanggung Jawab Ruangan{' '}
              <span className="rmb-contact-dialog__req">*</span>
            </label>

            <input
              ref={fileInputRef}
              id="rmb-contact-proof-file"
              data-testid="room-contact-proof-input"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
              className="rmb-contact-dialog__file-input"
              onChange={handleFileChange}
            />

            {!selectedFile ? (
              <button
                type="button"
                className="rmb-contact-dialog__dropzone"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={18} aria-hidden="true" />
                <span className="rmb-contact-dialog__dropzone-title">
                  Klik untuk unggah bukti konfirmasi
                </span>
                <span className="rmb-contact-dialog__dropzone-hint">
                  Screenshot chat WA / surat izin (JPG, PNG, WEBP, PDF • Maks. 5
                  MB)
                </span>
              </button>
            ) : (
              <div className="rmb-contact-dialog__file-card">
                <span
                  className="rmb-contact-dialog__file-icon"
                  aria-hidden="true"
                >
                  <FileText size={16} />
                </span>
                <div className="rmb-contact-dialog__file-info">
                  <span className="rmb-contact-dialog__file-name">
                    {selectedFile.name}
                  </span>
                  <span className="rmb-contact-dialog__file-meta">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    <span>{formatFileSize(selectedFile.size)} • Siap dikirim</span>
                  </span>
                </div>
                <button
                  type="button"
                  className="rmb-contact-dialog__file-remove"
                  aria-label="Hapus file bukti"
                  onClick={handleClearFile}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            )}

            {fileError && (
              <p className="rmb-contact-dialog__error" role="alert">
                {fileError}
              </p>
            )}
          </div>

          <div className="rmb-contact-dialog__field">
            <label
              htmlFor="rmb-contact-proof-note"
              className="rmb-contact-dialog__label"
            >
              Catatan Singkat (Opsional)
            </label>
            <Input
              id="rmb-contact-proof-note"
              placeholder="Contoh: Sudah konfirmasi via WhatsApp dengan penanggung jawab ruangan"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <AlertDialogFooter className="rmb-contact-dialog__footer">
          <Button
            type="button"
            variant="outline"
            size="md"
            className="rmb-contact-dialog__btn-cancel"
            onClick={handleClose}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            className="rmb-contact-dialog__btn-submit"
            disabled={!selectedFile}
            onClick={handleSubmit}
          >
            <span>Kirim bukti &amp; lanjutkan</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
