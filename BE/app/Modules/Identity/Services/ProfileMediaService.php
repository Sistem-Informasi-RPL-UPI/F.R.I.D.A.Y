<?php

namespace App\Modules\Identity\Services;

use Closure;
use finfo;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class ProfileMediaService
{
    public const DISK = 'public';

    public const MIN_SIZE_KB = 150;

    public const MAX_SIZE_KB = 1024;

    /**
     * @var list<string>
     */
    public const ALLOWED_TYPES = ['avatars', 'organization-logos'];

    /**
     * @var list<string>
     */
    public const ALLOWED_MIMES = [
        'image/jpeg',
        'image/png',
        'image/webp',
    ];

    /**
     * @return list<mixed>
     */
    public static function imageValidationRules(): array
    {
        return [
            'nullable',
            'file',
            'image',
            'min:'.self::MIN_SIZE_KB,
            'max:'.self::MAX_SIZE_KB,
            'mimetypes:image/jpeg,image/png,image/webp',
            'mimes:jpg,jpeg,png,webp',
            static function (string $attribute, mixed $value, Closure $fail): void {
                if (! $value instanceof UploadedFile) {
                    return;
                }

                $detectedMime = self::detectRealMime($value);
                if (! in_array($detectedMime, self::ALLOWED_MIMES, true)) {
                    $fail('Format foto harus JPG, PNG, atau WebP yang valid.');
                }
            },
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

    public static function isValidFilename(string $filename): bool
    {
        return preg_match('/^[0-9a-f-]{36}\.(jpg|png|webp)$/i', $filename) === 1;
    }

    public static function publicUrl(string $type, ?string $path): ?string
    {
        if ($path === null || trim($path) === '') {
            return null;
        }

        return url('/api/v1/auth/media/'.$type.'/'.basename($path));
    }

    public function storeImage(UploadedFile $file, string $directory): string
    {
        $detectedMime = self::detectRealMime($file);
        if (! in_array($detectedMime, self::ALLOWED_MIMES, true)) {
            throw new RuntimeException('Format foto tidak didukung.');
        }

        $extension = $this->extensionForMime($detectedMime);
        $filename = Str::uuid()->toString().'.'.$extension;
        $storedPath = Storage::disk(self::DISK)->putFileAs($directory, $file, $filename);

        if ($storedPath === false) {
            throw new RuntimeException('Gagal menyimpan file foto profil.');
        }

        return $storedPath;
    }

    public function deleteIfExists(?string $path): void
    {
        if ($path === null || trim($path) === '') {
            return;
        }

        if (Storage::disk(self::DISK)->exists($path)) {
            Storage::disk(self::DISK)->delete($path);
        }
    }

    private function extensionForMime(string $mime): string
    {
        return match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };
    }
}
