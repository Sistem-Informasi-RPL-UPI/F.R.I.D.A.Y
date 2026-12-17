<?php

namespace App\Modules\Loans\Services;

use App\Models\User;
use App\Modules\Loans\Enums\RoomLoanDocumentType;
use App\Modules\Loans\Exceptions\RoomLoanDomainException;
use App\Modules\Loans\Models\RoomLoan;
use App\Modules\Loans\Models\RoomLoanDocument;
use Closure;
use finfo;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class RoomLoanDocumentService
{
    public const DISK = 'local';

    public const MAX_SIZE_KB = 10240;

    public const FINAL_DOCUMENT_MIN_SIZE_KB = 150;

    public const FINAL_DOCUMENT_MAX_SIZE_KB = 1024;

    /**
     * @var list<string>
     */
    public const FINAL_DOCUMENT_ALLOWED_MIMES = [
        'application/pdf',
    ];

    /**
     * @var list<string>
     */
    public const ALLOWED_MIMES = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'application/zip',
        'application/x-zip-compressed',
    ];

    /**
     * @return list<mixed>
     */
    public static function fileRulesOnly(): array
    {
        return [
            'file',
            'max:'.self::MAX_SIZE_KB,
            'mimetypes:application/pdf,image/jpeg,image/png,application/zip,application/x-zip-compressed',
            'mimes:pdf,jpg,jpeg,png,zip',
            static function (string $attribute, mixed $value, Closure $fail): void {
                if (! $value instanceof UploadedFile) {
                    return;
                }

                $detectedMime = self::detectRealMime($value);
                if (! in_array($detectedMime, self::ALLOWED_MIMES, true)) {
                    $fail('Isi file tidak sesuai dengan format PDF, JPG, PNG, atau ZIP yang valid.');
                }
            },
        ];
    }

    /**
     * Validation rules khusus dokumen final: PDF only, min 150 KB, maks 1 MB.
     *
     * @return list<mixed>
     */
    public static function finalDocumentFileRulesOnly(): array
    {
        return [
            'file',
            'min:'.self::FINAL_DOCUMENT_MIN_SIZE_KB,
            'max:'.self::FINAL_DOCUMENT_MAX_SIZE_KB,
            'mimetypes:application/pdf',
            'mimes:pdf',
            static function (string $attribute, mixed $value, Closure $fail): void {
                if (! $value instanceof UploadedFile) {
                    return;
                }

                $detectedMime = self::detectRealMime($value);
                if (! in_array($detectedMime, self::FINAL_DOCUMENT_ALLOWED_MIMES, true)) {
                    $fail('Isi file dokumen final harus berupa PDF yang valid.');
                }
            },
        ];
    }

    /**
     * @return list<mixed>
     */
    public static function fileValidationRules(bool $required = true): array
    {
        return [
            $required ? 'required' : 'nullable',
            ...self::fileRulesOnly(),
        ];
    }

    public static function detectRealMime(UploadedFile $file): string
    {
        $realPath = $file->getRealPath();
        if (is_string($realPath) && $realPath !== '' && is_file($realPath) && class_exists(finfo::class)) {
            $inspector = new finfo(FILEINFO_MIME_TYPE);
            $detected = $inspector->file($realPath);
            if (is_string($detected) && $detected !== '') {
                return $detected;
            }
        }

        return (string) ($file->getMimeType() ?? '');
    }

    public function storeDocument(
        RoomLoan $loan,
        UploadedFile $file,
        RoomLoanDocumentType $type,
        User $uploader,
        bool $replaceCurrent = true,
    ): RoomLoanDocument {
        $detectedMime = self::detectRealMime($file);
        if (! in_array($detectedMime, self::ALLOWED_MIMES, true)) {
            throw new RoomLoanDomainException(
                'Tipe isi file tidak didukung. Hanya PDF, JPG, atau PNG yang diperbolehkan.',
                'invalid_document_mime',
                422,
            );
        }

        $extension = $this->extensionForMime($detectedMime);
        $directory = "room-loans/{$loan->id}/{$type->value}";
        $filename = Str::uuid()->toString().'.'.$extension;
        $storedPath = Storage::disk(self::DISK)->putFileAs($directory, $file, $filename);

        if ($storedPath === false) {
            throw new RoomLoanDomainException(
                'Gagal menyimpan dokumen ke penyimpanan privat.',
                'document_storage_failed',
                500,
            );
        }

        try {
            if ($replaceCurrent) {
                RoomLoanDocument::query()
                    ->where('room_loan_id', $loan->id)
                    ->where('document_type', $type->value)
                    ->where('is_current', true)
                    ->update(['is_current' => false]);
            }

            $nextVersion = ((int) RoomLoanDocument::query()
                ->where('room_loan_id', $loan->id)
                ->where('document_type', $type->value)
                ->max('version')) + 1;

            return RoomLoanDocument::query()->create([
                'room_loan_id' => $loan->id,
                'document_type' => $type->value,
                'version' => $nextVersion,
                'is_current' => true,
                'disk' => self::DISK,
                'storage_path' => $storedPath,
                'original_filename' => $file->getClientOriginalName(),
                'mime_type' => $detectedMime,
                'size_bytes' => (int) $file->getSize(),
                'uploaded_by' => $uploader->id,
            ]);
        } catch (Throwable $e) {
            Storage::disk(self::DISK)->delete($storedPath);

            throw $e;
        }
    }

    /**
     * @param  array<int, UploadedFile>  $files
     * @return list<RoomLoanDocument>
     */
    public function storeSupportingDocuments(RoomLoan $loan, array $files, User $uploader): array
    {
        if ($files === []) {
            return [];
        }

        RoomLoanDocument::query()
            ->where('room_loan_id', $loan->id)
            ->where('document_type', RoomLoanDocumentType::Pendukung->value)
            ->where('is_current', true)
            ->update(['is_current' => false]);

        $stored = [];
        foreach ($files as $file) {
            if ($file instanceof UploadedFile) {
                $stored[] = $this->storeDocument(
                    loan: $loan,
                    file: $file,
                    type: RoomLoanDocumentType::Pendukung,
                    uploader: $uploader,
                    replaceCurrent: false,
                );
            }
        }

        return $stored;
    }

    public function canUserAccessDocument(User $user, RoomLoanDocument $document): bool
    {
        $document->loadMissing('roomLoan');
        $loan = $document->roomLoan;

        if ($user->canViewAllLoans()) {
            return true;
        }

        if ($loan === null || $loan->user_id !== $user->id) {
            return false;
        }

        return $this->isDocumentVisibleToOwner($loan, $document);
    }

    public function isDocumentVisibleToOwner(RoomLoan $loan, RoomLoanDocument $document): bool
    {
        return true;
    }

    public function streamDownload(User $user, RoomLoanDocument $document, bool $inline = false): StreamedResponse
    {
        if (! $this->canUserAccessDocument($user, $document)) {
            $document->loadMissing('roomLoan');
            $isOwner = $document->roomLoan !== null && $document->roomLoan->user_id === $user->id;

            if ($isOwner) {
                throw new RoomLoanDomainException(
                    'Surat pengantar belum tersedia untuk pengajuan ini.',
                    'document_not_available',
                    403,
                );
            }

            throw new RoomLoanDomainException(
                'Anda tidak memiliki izin mengakses dokumen ini.',
                'forbidden',
                403,
            );
        }

        if (! Storage::disk($document->disk)->exists($document->storage_path)) {
            throw new RoomLoanDomainException(
                'File dokumen tidak ditemukan di penyimpanan.',
                'document_not_found',
                404,
            );
        }

        $headers = [
            'Content-Type' => $document->mime_type,
            'X-Content-Type-Options' => 'nosniff',
        ];

        if ($inline) {
            return Storage::disk($document->disk)->response(
                $document->storage_path,
                $document->original_filename,
                $headers,
            );
        }

        return Storage::disk($document->disk)->download(
            $document->storage_path,
            $document->original_filename,
            $headers,
        );
    }

    private function extensionForMime(string $mime): string
    {
        return match ($mime) {
            'application/pdf' => 'pdf',
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'application/zip', 'application/x-zip-compressed' => 'zip',
            default => 'bin',
        };
    }
}
