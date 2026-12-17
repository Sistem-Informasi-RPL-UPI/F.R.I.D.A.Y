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
        ], [
            'password.min' => 'Kata sandi minimal 8 karakter.',
            'password.numbers' => 'Kata sandi harus mengandung minimal 1 angka.',
            'password.regex' => 'Kata sandi hanya boleh mengandung huruf dan angka.',
        ])->validate();
        DB::transaction(function () use ($user, $input): void {
            $user->forceFill([
                'password' => Hash::make($input['password']),
                'remember_token' => null,
                'email_verified_at' => $user->email_verified_at ?? now(),
                'activated_at' => now(),
            ])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
        });
    }
}
