<?php

namespace App\Modules\Identity\Actions;

use App\Models\User;
use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateStudent implements CreatesNewUsers
{
    public function create(array $input): User
    {
        $validator = Validator::make($input, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email:rfc', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);
        $validator->after(function ($validator) use ($input): void {
            if (isset($input['email']) && ! UniversityDomain::allows(strtolower($input['email']))) {
                $validator->errors()->add('email', 'Email harus menggunakan domain universitas yang diizinkan.');
            }
        });
        $validator->validate();

        return User::query()->create([
            'name' => $input['name'],
            'email' => strtolower($input['email']),
            'password' => Hash::make($input['password']),
            'role' => 'student',
            'is_active' => true,
            'activated_at' => null,
        ]);
    }
}
