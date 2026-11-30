<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Identity\Http\Requests\LoginRequest;
use App\Modules\Identity\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        if (! Auth::attempt($credentials)) {
            return response()->json([
                'message' => 'Invalid credentials.',
                'code' => 'INVALID_CREDENTIALS',
            ], 422);
        }

        $user = Auth::user();
        if (! $user || ! $user->is_active) {
            Auth::logout();

            return response()->json([
                'message' => 'Account is inactive.',
                'code' => 'ACCOUNT_INACTIVE',
            ], 403);
        }

        $request->session()->regenerate();

        return (new UserResource($this->loadIdentityRelations($user)))->response();
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($this->loadIdentityRelations($request->user()));
    }

    public function updateProfile(Request $request): UserResource
    {
        $user = $request->user();

        if ($user->isPjMataKuliah()) {
            $validated = $request->validate([
                'phone' => ['nullable', 'string', 'max:24'],
            ]);
        } else {
            $validated = $request->validate([
                'name' => ['sometimes', 'string', 'max:255'],
                'phone' => ['nullable', 'string', 'max:24'],
            ]);
        }

        $user->update($validated);

        return new UserResource($this->loadIdentityRelations($user->fresh()));
    }

    public function logout(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    private function loadIdentityRelations(User $user): User
    {
        return $user->loadMissing([
            'studyProgram',
            'activePjAssignment.scheduleRequirement.course',
            'activePjAssignment.scheduleRequirement.studentClass',
            'activePjAssignment.scheduleRequirement.lecturer',
        ]);
    }
}
