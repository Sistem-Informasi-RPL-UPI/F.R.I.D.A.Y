<?php

namespace App\Modules\Loans\Models;

use App\Models\User;
use App\Modules\Facilities\Models\Item;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ItemLoan extends Model
{
    protected $fillable = [
        'user_id',
        'room_loan_id',
        'item_id',
        'quantity',
        'purpose',
        'borrowed_at',
        'due_at',
        'returned_at',
        'is_returned_checked',
        'returned_checked_at',
        'returned_checked_by',
        'return_condition_note',
        'status',
        'reviewed_by',
        'reviewed_at',
        'rejection_reason',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'borrowed_at' => 'datetime',
            'due_at' => 'datetime',
            'returned_at' => 'datetime',
            'is_returned_checked' => 'boolean',
            'returned_checked_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function roomLoan(): BelongsTo
    {
        return $this->belongsTo(RoomLoan::class);
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    public function returnedChecker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'returned_checked_by');
    }
}
