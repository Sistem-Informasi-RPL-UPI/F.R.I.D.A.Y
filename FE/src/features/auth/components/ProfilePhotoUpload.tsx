import { ImageUp, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Button, Label } from '@/shared/ui';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export interface ProfilePhotoUploadProps {
  id: string;
  label: string;
  hint?: string;
  currentUrl?: string | null;
  selectedFile: File | null;
  removed: boolean;
  fallbackText: string;
  shape?: 'circle' | 'rounded';
  disabled?: boolean;
  error?: string;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
}

export function ProfilePhotoUpload({
  id,
  label,
  hint = 'Format JPG, PNG, atau WebP, maksimal 2 MB.',
  currentUrl,
  selectedFile,
  removed,
  fallbackText,
  shape = 'circle',
  disabled = false,
  error,
  onFileChange,
  onRemove,
}: ProfilePhotoUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const objectUrl = useMemo(
    () => (selectedFile ? URL.createObjectURL(selectedFile) : null),
    [selectedFile],
  );

  useEffect(() => {
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [objectUrl]);

  const previewUrl = objectUrl ?? (removed ? null : (currentUrl ?? null));
  const hasPhoto = Boolean(previewUrl);
  const isLogo = label.toLowerCase().includes('logo');
  const uploadLabel = hasPhoto
    ? isLogo
      ? 'Ganti Logo'
      : 'Ganti Foto'
    : isLogo
      ? 'Unggah Logo'
      : 'Unggah Foto';

  function handleInputChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file) {
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setLocalError('Format file harus JPG, PNG, atau WebP.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setLocalError('Ukuran file maksimal 2 MB.');
      return;
    }

    setLocalError(null);
    onFileChange(file);
  }

  function handleRemoveClick(): void {
    setLocalError(null);
    onRemove();
  }

  const displayError = error ?? localError;
  const shapeClass =
    shape === 'circle' ? 'rounded-full' : 'rounded-[var(--radius-md)]';

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>

      <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-md)] border border-border bg-surface-muted/60 p-3.5">
        <div
          className={`flex size-20 shrink-0 items-center justify-center overflow-hidden border border-border bg-primary-soft font-heading text-[length:var(--text-h6-size)] font-bold text-primary ${shapeClass}`}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={label}
              width={80}
              height={80}
              className="size-full object-cover"
            />
          ) : (
            <span aria-hidden="true">
              {fallbackText.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={disabled}
            onChange={handleInputChange}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <ImageUp className="size-4" aria-hidden="true" />
              <span>{uploadLabel}</span>
            </Button>

            {hasPhoto ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={handleRemoveClick}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>Hapus</span>
              </Button>
            ) : null}
          </div>

          <p className="m-0 text-[length:var(--text-caption-size)] text-ink-muted">
            {selectedFile ? selectedFile.name : hint}
          </p>
        </div>
      </div>

      {displayError ? (
        <span
          className="text-[length:var(--text-body-sm-size)] text-danger"
          role="alert"
        >
          {displayError}
        </span>
      ) : null}
    </div>
  );
}
