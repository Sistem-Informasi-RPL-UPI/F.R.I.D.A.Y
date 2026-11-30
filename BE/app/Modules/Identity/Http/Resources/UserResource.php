<?php

namespace App\Modules\Identity\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'nim_nip' => $this->nim_nip,
            'phone' => $this->phone,
            'is_active' => $this->is_active,
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'activated_at' => $this->activated_at?->toISOString(),
            'organization' => $this->organization ? [
                'id' => $this->organization->id,
                'code' => $this->organization->code,
                'name' => $this->organization->name,
                'faculty' => $this->organization->faculty,
                'logo_url' => $this->organization->logo_url,
                'contact_email' => $this->organization->contact_email,
                'contact_phone' => $this->organization->contact_phone,
            ] : null,
        ];
    }
}
