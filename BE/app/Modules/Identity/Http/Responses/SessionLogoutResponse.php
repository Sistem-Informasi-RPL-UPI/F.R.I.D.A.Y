<?php

namespace App\Modules\Identity\Http\Responses;

use Laravel\Fortify\Contracts\LogoutResponse;
use Symfony\Component\HttpFoundation\Response;

class SessionLogoutResponse implements LogoutResponse
{
    public function toResponse(mixed $request): Response
    {
        return response()->noContent();
    }
}
