import { ImageUp, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Label,
  Text,
} from '@/shared/ui';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MIN_IMAGE_BYTES = 150 * 1024;
const MAX_IMAGE_BYTES = 1024 * 1024;

export interface ProfilePhotoUploadProps {
  id: string;
  label: string;
  hint?: string;
  currentUrl?: string | null;
  selectedFile: File | null;
  removed: boolean;
  fallbackText: string;
  shape?: 'circle' | 'rounded';
  compact?: boolean;
  disabled?: boolean;
  error?: string;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
}

export function ProfilePhotoUpload({
  id,
  label,
  hint = 'Format JPG, PNG, atau WebP, ukuran 150 KB – 1 MB.',
  currentUrl,
  selectedFile,
  removed,
  fallbackText,
  shape = 'circle',
  compact = false,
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

    if (file.size < MIN_IMAGE_BYTES) {
      setLocalError('Ukuran file minimal 150 KB.');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setLocalError('Ukuran file maksimal 1 MB.');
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
  const isRounded = shape === 'rounded';
  const UploadIcon = compact ? Upload : ImageUp;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>

      <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-md)] border border-border bg-surface-muted/60 p-3.5">
        <Avatar
          className={cn(
            compact
              ? 'size-[3.625rem] bg-primary-soft'
              : 'size-20 border border-border bg-primary-soft',
            isRounded ? 'rounded-[var(--radius-md)]' : 'rounded-full',
          )}
        >
          {previewUrl ? (
            <AvatarImage src={previewUrl} alt={label} width={80} height={80} />
          ) : null}
          <AvatarFallback
            className={cn(
              'text-[length:var(--text-h6-size)]',
              isRounded && 'rounded-[var(--radius-md)]',
            )}
          >
            {fallbackText.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col',
            compact ? 'gap-1' : 'gap-2',
          )}
        >
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={compact ? -1 : undefined}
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
              <UploadIcon className="size-4" aria-hidden="true" />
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

          <Text
            size="sm"
            tone="muted"
            className={cn(
              'text-[length:var(--text-caption-size)]',
              compact ? 'wrap-anywhere' : 'truncate',
            )}
          >
            {selectedFile ? selectedFile.name : hint}
          </Text>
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
