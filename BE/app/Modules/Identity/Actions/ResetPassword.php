<?php

namespace App\Modules\Identity\Actions;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Laravel\Fortify\Contracts\ResetsUserPasswords;

class ResetPassword implements ResetsUserPasswords
{
    public function reset(User $user, array $input): void
    {
        validator($input, [
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ])->validate();
        DB::transaction(function () use ($user, $input): void {
            $user->forceFill([
                'password' => Hash::make($input['password']),
                'remember_token' => null,
                'activated_at' => $user->role === 'student' && ! $user->hasVerifiedEmail()
                    ? $user->activated_at
                    : now(),
            ])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
        });
    }
}
