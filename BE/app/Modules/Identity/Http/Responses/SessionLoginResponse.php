<?php

namespace App\Modules\Identity\Http\Responses;

use App\Modules\Identity\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Laravel\Fortify\Contracts\LoginResponse;

class SessionLoginResponse implements LoginResponse
{
    public function toResponse(mixed $request): JsonResponse
    {
        $user = Auth::guard('web')->user();
        $user?->loadMissing('organization');

        return (new UserResource($user))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }
}
