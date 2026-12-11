<?php

use App\Http\Middleware\EnsureAccountActive;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\RequireSpaSession;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withCommands([
        __DIR__.'/../app/Modules/ScheduleChanges/Console/Commands',
        __DIR__.'/../app/Modules/Loans/Console/Commands',
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->alias([
            'active.account' => EnsureAccountActive::class,
            'role' => EnsureRole::class,
            'spa.session' => RequireSpaSession::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->render(function (ValidationException $exception, Request $request): ?JsonResponse {
            if (! $request->is('api/*')) {
                return null;
            }
            $errors = $exception->errors();
            if ($request->is('api/v1/auth/login') && in_array(trans('auth.failed'), $errors['email'] ?? [], true)) {
                return response()->json([
                    'message' => 'Email atau kata sandi tidak valid.',
                    'code' => 'invalid_credentials',
                ], 422);
            }

            return response()->json([
                'message' => 'Data yang dikirim tidak valid.',
                'code' => 'validation_failed',
                'errors' => $errors,
            ], 422);
        });
        $exceptions->render(function (AuthenticationException $exception, Request $request): ?JsonResponse {
            return $request->is('api/*')
                ? response()->json(['message' => 'Autentikasi diperlukan.', 'code' => 'unauthenticated'], 401)
                : null;
        });
        $exceptions->render(function (AuthorizationException $exception, Request $request): ?JsonResponse {
            return $request->is('api/*')
                ? response()->json(['message' => 'Anda tidak memiliki izin untuk melakukan tindakan ini.', 'code' => 'forbidden'], 403)
                : null;
        });
        $exceptions->render(function (TokenMismatchException $exception, Request $request): ?JsonResponse {
            return $request->is('api/*')
                ? response()->json(['message' => 'Sesi atau token CSRF tidak valid.', 'code' => 'csrf_token_mismatch'], 419)
                : null;
        });
        $exceptions->render(function (ThrottleRequestsException $exception, Request $request): ?JsonResponse {
            return $request->is('api/*')
                ? response()->json(
                    ['message' => 'Terlalu banyak percobaan. Coba lagi nanti.', 'code' => 'too_many_requests'],
                    429,
                    $exception->getHeaders(),
                )
                : null;
        });
        $exceptions->render(function (NotFoundHttpException $exception, Request $request): ?JsonResponse {
            return $request->is('api/*')
                ? response()->json(['message' => 'Resource tidak ditemukan.', 'code' => 'not_found'], 404)
                : null;
        });
        $exceptions->render(function (MethodNotAllowedHttpException $exception, Request $request): ?JsonResponse {
            return $request->is('api/*')
                ? response()->json(['message' => 'Metode HTTP tidak didukung.', 'code' => 'method_not_allowed'], 405, $exception->getHeaders())
                : null;
        });
    })->create();
