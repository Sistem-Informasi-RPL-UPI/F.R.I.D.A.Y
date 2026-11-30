<?php

use App\Modules\Identity\Http\Controllers\AccountController;
use App\Modules\Identity\Http\Controllers\AuthController;
use App\Modules\Identity\Http\Controllers\DomainController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;

Route::prefix('auth')->name('identity.')->group(function (): void {
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])
        ->middleware('spa.session')
        ->middleware('throttle:identity-login')
        ->name('login');
    Route::post('/register', [AuthController::class, 'register'])
        ->middleware('spa.session')
        ->middleware('throttle:10,1')
        ->name('register');
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('spa.session')
        ->middleware('throttle:5,1')
        ->name('password.request');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('spa.session')
        ->middleware('throttle:5,1')
        ->name('password.reset');

    Route::post('/verification/resend', [AuthController::class, 'resendVerification'])
        ->middleware('spa.session')
        ->middleware('throttle:6,1')
        ->name('verification.resend');
    Route::middleware(['auth:sanctum', 'active.account'])->group(function (): void {
        Route::get('/me', [AuthController::class, 'me'])->name('me');
        Route::patch('/profile', [AuthController::class, 'updateProfile'])->name('profile.update');
        Route::post('/password/change', [AuthController::class, 'changePassword'])
            ->middleware('spa.session')
            ->name('password.change');
        Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])
            ->middleware('spa.session')
            ->name('logout');
        Route::middleware('role:super_admin')->prefix('users')->name('users.')->group(function (): void {
            Route::get('/', [AccountController::class, 'index'])->name('index');
            Route::post('/', [AccountController::class, 'store'])->name('store');
            Route::patch('/{user}', [AccountController::class, 'update'])->name('update');
            Route::post('/{user}/activate', [AccountController::class, 'activate'])->name('activate');
            Route::post('/{user}/deactivate', [AccountController::class, 'deactivate'])->name('deactivate');
        });
        Route::middleware('role:super_admin')->group(function (): void {
            Route::get('/university-domains', [DomainController::class, 'index'])->name('university-domains.index');
            Route::post('/university-domains', [DomainController::class, 'store'])->name('university-domains.store');
            Route::patch('/university-domains/{universityDomain}', [DomainController::class, 'update'])->name('university-domains.update');
        });
    });

    Route::get('/verification/{id}/{hash}', [AuthController::class, 'verifyEmail'])
        ->middleware(['signed', 'throttle:6,1'])
        ->name('verification.verify');
});
