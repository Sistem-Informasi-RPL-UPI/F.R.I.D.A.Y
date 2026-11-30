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
        $role = $user?->role;

        if (! $user || (! in_array($role, $roles, true) && ! ($role === 'admin' && in_array('super_admin', $roles, true)))) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
                'code' => 'forbidden',
            ], 403);
        }

        return $next($request);
    }
}
