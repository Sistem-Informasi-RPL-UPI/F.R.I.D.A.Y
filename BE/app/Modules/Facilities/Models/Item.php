<?php

namespace App\Modules\Facilities\Models;

use Illuminate\Database\Eloquent\Model;

class Item extends Model
{
    protected $fillable = [
        'code',
        'name',
        'category',
        'description',
        'location',
        'total_stock',
        'available_stock',
        'max_per_loan',
        'condition',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'total_stock' => 'integer',
            'available_stock' => 'integer',
            'max_per_loan' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
