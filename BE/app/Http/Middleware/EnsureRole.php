<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user || ! $user->hasRole(...$roles)) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
                'code' => 'forbidden',
            ], 403);
        }

        return $next($request);
    }
}
