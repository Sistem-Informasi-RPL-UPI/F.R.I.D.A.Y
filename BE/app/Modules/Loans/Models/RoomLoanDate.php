<?php

namespace App\Modules\Loans\Models;

use Illuminate\Database\Eloquent\Model;

class RoomLoanDate extends Model
{
    public $timestamps = false;

    protected $fillable = ['booking_date'];

    protected function casts(): array
    {
        return ['booking_date' => 'date'];
    }
}
