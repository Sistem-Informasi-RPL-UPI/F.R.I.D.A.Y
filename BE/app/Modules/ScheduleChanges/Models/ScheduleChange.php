<?php

namespace App\Modules\ScheduleChanges\Models;

use App\Models\User;
use App\Modules\Facilities\Models\Room;
use App\Modules\Scheduling\Models\ScheduleEntry;
use App\Modules\Scheduling\Models\ScheduleRequirement;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScheduleChange extends Model
{
    public const TYPE_TEMPORARY = 'temporary';

    public const TYPE_PERMANENT = 'permanent';

    public const STATUS_PENDING = 'pending';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_REJECTED = 'rejected';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUS_EXPIRED = 'expired';

    public const HOST_STATUS_NOT_REQUIRED = 'not_required';

    public const HOST_STATUS_PENDING = 'pending';

    public const HOST_STATUS_APPROVED = 'approved';

    public const HOST_STATUS_REJECTED = 'rejected';

    public const MODE_SLOT = 'slot';

    public const MODE_MANUAL = 'manual';

    protected $fillable = [
        'schedule_entry_id',
        'schedule_requirement_id',
        'requested_by',
        'change_type',
        'target_room_id',
        'target_date',
        'target_day_of_week',
        'target_start_time',
        'target_end_time',
        'time_input_mode',
        'skip_break',
        'reason',
        'notes',
        'confirmation_proof_path',
        'confirmation_proof_name',
        'confirmation_proof_note',
        'status',
        'is_merge_request',
        'merge_target_entry_id',
        'merge_target_change_id',
        'host_pj_user_id',
        'host_pj_status',
        'host_pj_responded_at',
        'host_pj_rejection_reason',
        'effective_from',
        'effective_until',
        'reviewed_by',
        'reviewed_at',
        'rejection_reason',
        'expires_at',
        'midpoint_reminded_at',
    ];

    protected function casts(): array
    {
        return [
            'target_date' => 'date',
            'effective_from' => 'date',
            'effective_until' => 'date',
            'target_day_of_week' => 'integer',
            'skip_break' => 'boolean',
            'is_merge_request' => 'boolean',
            'host_pj_responded_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'expires_at' => 'datetime',
            'midpoint_reminded_at' => 'datetime',
        ];
    }

    public function scheduleEntry(): BelongsTo
    {
        return $this->belongsTo(ScheduleEntry::class);
    }

    public function scheduleRequirement(): BelongsTo
    {
        return $this->belongsTo(ScheduleRequirement::class);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function targetRoom(): BelongsTo
    {
        return $this->belongsTo(Room::class, 'target_room_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function hostPj(): BelongsTo
    {
        return $this->belongsTo(User::class, 'host_pj_user_id');
    }

    public function mergeTargetEntry(): BelongsTo
    {
        return $this->belongsTo(ScheduleEntry::class, 'merge_target_entry_id');
    }

    public function mergeTargetChange(): BelongsTo
    {
        return $this->belongsTo(self::class, 'merge_target_change_id');
    }
}
