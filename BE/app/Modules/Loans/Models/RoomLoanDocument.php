<?php

namespace App\Modules\Loans\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RoomLoanDocument extends Model
{
    protected $fillable = [
        'room_loan_id',
        'document_type',
        'version',
        'is_current',
        'disk',
        'storage_path',
        'original_filename',
        'mime_type',
        'size_bytes',
        'uploaded_by',
    ];

    protected $hidden = [
        'disk',
        'storage_path',
    ];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'is_current' => 'boolean',
            'size_bytes' => 'integer',
        ];
    }

    public function roomLoan(): BelongsTo
    {
        return $this->belongsTo(RoomLoan::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
