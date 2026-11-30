<?php

namespace App\Providers;

use App\Modules\Identity\Actions\CreateStudent;
use App\Modules\Identity\Actions\ResetPassword;
use App\Modules\Identity\Http\Requests\LoginRequest;
use Illuminate\Support\ServiceProvider;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Http\Requests\LoginRequest as FortifyLoginRequest;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->mergeConfigFrom(base_path('config/fortify.php'), 'fortify');
        $this->app->bind(FortifyLoginRequest::class, LoginRequest::class);
        Fortify::ignoreRoutes();
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        Fortify::createUsersUsing(CreateStudent::class);
        Fortify::resetUserPasswordsUsing(ResetPassword::class);
    }
}
