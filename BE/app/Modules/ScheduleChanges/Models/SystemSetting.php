<?php

namespace App\Modules\ScheduleChanges\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SystemSetting extends Model
{
    public const KEY_APPROVAL_DEADLINE_BUSINESS_DAYS = 'approval_deadline_business_days';

    public const DEFAULT_APPROVAL_DEADLINE_BUSINESS_DAYS = 3;

    public const KEY_ORG_ADMIN_REVIEW_DEADLINE_DAYS = 'org_admin_review_deadline_business_days';

    public const DEFAULT_ORG_ADMIN_REVIEW_DEADLINE_DAYS = 3;

    public const KEY_ORG_REVISION_DEADLINE_DAYS = 'org_revision_deadline_business_days';

    public const DEFAULT_ORG_REVISION_DEADLINE_DAYS = 3;

    public const KEY_ORG_SIK_DEADLINE_DAYS = 'org_sik_upload_deadline_business_days';

    public const DEFAULT_ORG_SIK_DEADLINE_DAYS = 7;

    protected $fillable = [
        'key',
        'value',
        'description',
        'updated_by',
    ];

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function getApprovalDeadlineBusinessDays(): int
    {
        return self::getPositiveIntSetting(
            self::KEY_APPROVAL_DEADLINE_BUSINESS_DAYS,
            self::DEFAULT_APPROVAL_DEADLINE_BUSINESS_DAYS,
        );
    }

    public static function setApprovalDeadlineBusinessDays(int $days, ?int $updatedBy = null): self
    {
        return self::setIntSetting(
            key: self::KEY_APPROVAL_DEADLINE_BUSINESS_DAYS,
            days: $days,
            description: 'Batas waktu respons admin (dalam hari kerja Senin-Jumat) untuk pengajuan perubahan jadwal dan gabung kelas.',
            updatedBy: $updatedBy,
        );
    }

    public static function getOrgAdminReviewDeadlineBusinessDays(): int
    {
        return self::getPositiveIntSetting(
            self::KEY_ORG_ADMIN_REVIEW_DEADLINE_DAYS,
            self::DEFAULT_ORG_ADMIN_REVIEW_DEADLINE_DAYS,
        );
    }

    public static function setOrgAdminReviewDeadlineBusinessDays(int $days, ?int $updatedBy = null): self
    {
        return self::setIntSetting(
            key: self::KEY_ORG_ADMIN_REVIEW_DEADLINE_DAYS,
            days: $days,
            description: 'Batas waktu verifikasi awal dan verifikasi SIK oleh admin (hari kerja Senin-Jumat) untuk peminjaman ruangan organisasi.',
            updatedBy: $updatedBy,
        );
    }

    public static function getOrgRevisionDeadlineBusinessDays(): int
    {
        return self::getPositiveIntSetting(
            self::KEY_ORG_REVISION_DEADLINE_DAYS,
            self::DEFAULT_ORG_REVISION_DEADLINE_DAYS,
        );
    }

    public static function setOrgRevisionDeadlineBusinessDays(int $days, ?int $updatedBy = null): self
    {
        return self::setIntSetting(
            key: self::KEY_ORG_REVISION_DEADLINE_DAYS,
            days: $days,
            description: 'Batas waktu revisi berkas oleh organisasi (hari kerja Senin-Jumat) saat status Perlu Revisi.',
            updatedBy: $updatedBy,
        );
    }

    public static function getOrgSikDeadlineBusinessDays(): int
    {
        return self::getPositiveIntSetting(
            self::KEY_ORG_SIK_DEADLINE_DAYS,
            self::DEFAULT_ORG_SIK_DEADLINE_DAYS,
        );
    }

    public static function setOrgSikDeadlineBusinessDays(int $days, ?int $updatedBy = null): self
    {
        return self::setIntSetting(
            key: self::KEY_ORG_SIK_DEADLINE_DAYS,
            days: $days,
            description: 'Batas waktu upload scan SIK oleh organisasi (hari kerja Senin-Jumat) untuk peminjaman ruangan organisasi.',
            updatedBy: $updatedBy,
        );
    }

    private static function getPositiveIntSetting(string $key, int $default): int
    {
        $raw = static::query()
            ->where('key', $key)
            ->value('value');

        $parsed = is_numeric($raw) ? (int) $raw : 0;

        return $parsed > 0 ? $parsed : $default;
    }

    private static function setIntSetting(string $key, int $days, string $description, ?int $updatedBy = null): self
    {
        return static::query()->updateOrCreate(
            ['key' => $key],
            [
                'value' => (string) $days,
                'description' => $description,
                'updated_by' => $updatedBy,
            ],
        );
    }
}
