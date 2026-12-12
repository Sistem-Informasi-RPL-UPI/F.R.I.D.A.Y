<?php

namespace App\Modules\Loans\Models;

use App\Models\User;
use App\Modules\Facilities\Models\Room;
use App\Modules\Loans\Enums\RoomLoanStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RoomLoan extends Model
{
    public const MODE_SLOT = 'slot';

    public const MODE_MANUAL = 'manual';

    public const REVISION_STAGE_INITIAL = 'initial';

    public const REVISION_STAGE_SIK = 'sik';

    protected $fillable = [
        'approval_code',
        'user_id',
        'room_id',
        'event_name',
        'organization_name',
        'pic_name',
        'pic_phone',
        'purpose',
        'event_description',
        'booking_date',
        'start_time',
        'end_time',
        'time_input_mode',
        'start_at',
        'end_at',
        'attendee_count',
        'status',
        'revision_stage',
        'revision_note',
        'reviewed_by',
        'reviewed_at',
        'verified_by',
        'verified_at',
        'sik_submitted_at',
        'final_document_submitted_at',
        'archived_by',
        'archived_at',
        'items_returned_at',
        'sik_verified_by',
        'sik_verified_at',
        'sik_deadline_at',
        'expires_at',
        'midpoint_reminded_at',
        'rejection_reason',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'booking_date' => 'date',
            'start_at' => 'datetime',
            'end_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'verified_at' => 'datetime',
            'sik_submitted_at' => 'datetime',
            'final_document_submitted_at' => 'datetime',
            'archived_at' => 'datetime',
            'items_returned_at' => 'datetime',
            'sik_verified_at' => 'datetime',
            'sik_deadline_at' => 'datetime',
            'expires_at' => 'datetime',
            'midpoint_reminded_at' => 'datetime',
            'attendee_count' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function sikVerifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sik_verified_by');
    }

    public function archivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'archived_by');
    }

    public function itemLoans(): HasMany
    {
        return $this->hasMany(ItemLoan::class);
    }

    public function extraDates(): HasMany
    {
        return $this->hasMany(RoomLoanDate::class)->orderBy('booking_date');
    }

    /** @return list<string> */
    public function bookingDateStrings(): array
    {
        $firstDate = $this->booking_date ?? $this->start_at;

        return $firstDate === null ? [] : [
            $firstDate->toDateString(),
            ...$this->extraDates->map(fn (RoomLoanDate $date): string => $date->booking_date->toDateString()),
        ];
    }

    public function documents(): HasMany
    {
        return $this->hasMany(RoomLoanDocument::class);
    }

    public function currentDocuments(): HasMany
    {
        return $this->hasMany(RoomLoanDocument::class)->where('is_current', true);
    }

    public function statusEnum(): ?RoomLoanStatus
    {
        return RoomLoanStatus::tryFrom((string) $this->status);
    }

    public function isHoldingSlot(): bool
    {
        return in_array($this->status, RoomLoanStatus::blockingValues(), true);
    }
}
