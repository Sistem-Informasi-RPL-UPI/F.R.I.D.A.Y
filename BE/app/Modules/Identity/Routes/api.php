<?php

use App\Modules\Identity\Http\Controllers\AccountController;
use App\Modules\Identity\Http\Controllers\AuthController;
use App\Modules\Identity\Http\Controllers\DomainController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;

Route::prefix('auth')->name('identity.')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register'])
        ->middleware(['spa.session', 'throttle:5,1'])
        ->name('register');
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])
        ->middleware('spa.session')
        ->middleware('throttle:identity-login')
        ->name('login');
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('spa.session')
        ->middleware('throttle:5,1')
        ->name('password.request');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('spa.session')
        ->middleware('throttle:5,1')
        ->name('password.reset');
    Route::get('/media/{type}/{filename}', [AuthController::class, 'showMedia'])
        ->whereIn('type', ['avatars', 'organization-logos'])
        ->where('filename', '[0-9a-fA-F-]{36}\.(jpg|png|webp)')
        ->name('media.show');
    Route::middleware(['auth:sanctum', 'active.account'])->group(function (): void {
        Route::get('/me', [AuthController::class, 'me'])->name('me');
        Route::get('/study-programs', [AuthController::class, 'studyPrograms'])->name('study-programs.index');
        Route::match(['post', 'patch'], '/profile', [AuthController::class, 'updateProfile'])->name('profile.update');
        Route::post('/password/change', [AuthController::class, 'changePassword'])
            ->middleware('spa.session')
            ->name('password.change');
        Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])
            ->middleware('spa.session')
            ->name('logout');
        Route::middleware('role:super_admin,akademik')->prefix('users')->name('users.')->group(function (): void {
            Route::get('/', [AccountController::class, 'index'])->name('index');
            Route::post('/', [AccountController::class, 'store'])->name('store');
            Route::patch('/{user}', [AccountController::class, 'update'])->name('update');
            Route::delete('/{user}', [AccountController::class, 'destroy'])->name('destroy');
            Route::post('/{user}/activate', [AccountController::class, 'activate'])->name('activate');
            Route::post('/{user}/deactivate', [AccountController::class, 'deactivate'])->name('deactivate');
            Route::post('/{user}/resend-invite', [AccountController::class, 'resendInvite'])->name('resend-invite');
        });
        Route::middleware('role:super_admin,akademik')->group(function (): void {
            Route::get('/university-domains', [DomainController::class, 'index'])->name('university-domains.index');
            Route::post('/university-domains', [DomainController::class, 'store'])->name('university-domains.store');
            Route::patch('/university-domains/{universityDomain}', [DomainController::class, 'update'])->name('university-domains.update');
        });
    });
});
