<?php

namespace App\Modules\ScheduleChanges\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SystemSetting extends Model
{
    public const KEY_APPROVAL_DEADLINE_BUSINESS_DAYS = 'approval_deadline_business_days';

    public const DEFAULT_APPROVAL_DEADLINE_BUSINESS_DAYS = 3;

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
        $raw = static::query()
            ->where('key', self::KEY_APPROVAL_DEADLINE_BUSINESS_DAYS)
            ->value('value');

        $parsed = is_numeric($raw) ? (int) $raw : 0;

        return $parsed > 0 ? $parsed : self::DEFAULT_APPROVAL_DEADLINE_BUSINESS_DAYS;
    }

    public static function setApprovalDeadlineBusinessDays(int $days, ?int $updatedBy = null): self
    {
        return static::query()->updateOrCreate(
            ['key' => self::KEY_APPROVAL_DEADLINE_BUSINESS_DAYS],
            [
                'value' => (string) $days,
                'description' => 'Batas waktu respons admin (dalam hari kerja Senin-Jumat) untuk pengajuan perubahan jadwal dan gabung kelas.',
                'updated_by' => $updatedBy,
            ],
        );
    }
}
