<?php

namespace App\Providers;

use App\Models\User;
use App\Modules\Identity\Http\Responses\SessionLoginResponse;
use App\Modules\Identity\Http\Responses\SessionLogoutResponse;
use App\Policies\UserPolicy;
use Illuminate\Auth\Notifications\ResetPassword as ResetPasswordNotification;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Laravel\Fortify\Contracts\LoginResponse;
use Laravel\Fortify\Contracts\LogoutResponse;
use Laravel\Fortify\Fortify;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(LoginResponse::class, SessionLoginResponse::class);
        $this->app->bind(LogoutResponse::class, SessionLogoutResponse::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(User::class, UserPolicy::class);
        PasswordRule::defaults(static fn (): PasswordRule => PasswordRule::min(8)->numbers()->rules(['regex:/^[A-Za-z0-9]+$/']));
        RateLimiter::for('identity-login', function (Request $request): Limit {
            $email = Str::lower((string) $request->input('email'));

            return Limit::perMinute(5)->by(Str::transliterate($email.'|'.$request->ip()));
        });
        Fortify::authenticateUsing(function (Request $request): ?User {
            $user = User::query()->where('email', Str::lower((string) $request->input('email')))->first();

            return $user && $user->canUseAccount() && Hash::check((string) $request->input('password'), $user->password)
                ? $user
                : null;
        });
        ResetPasswordNotification::createUrlUsing(static fn (User $user, string $token): string => rtrim(config('identity.frontend_url'), '/')
            .'/reset-password?'.http_build_query(['token' => $token, 'email' => $user->email]));
    }
}
