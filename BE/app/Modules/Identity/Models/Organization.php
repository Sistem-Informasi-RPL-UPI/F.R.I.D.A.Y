<?php

namespace App\Modules\Identity\Models;

use Database\Factories\Modules\Identity\Models\OrganizationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Organization extends Model
{
    /** @use HasFactory<OrganizationFactory> */
    use HasFactory;

    protected $fillable = ['user_id', 'code', 'name', 'faculty', 'logo_url', 'logo_path', 'contact_email', 'contact_phone'];
}
