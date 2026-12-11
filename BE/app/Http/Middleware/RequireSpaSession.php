<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireSpaSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->hasSession()) {
            return response()->json([
                'message' => 'Permintaan harus berasal dari origin SPA yang diizinkan.',
                'code' => 'invalid_request_context',
            ], 400);
        }

        return $next($request);
    }
}
