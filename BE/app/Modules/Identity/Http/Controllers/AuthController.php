<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Identity\Actions\CreateStudent;
use App\Modules\Identity\Actions\ResetPassword;
use App\Modules\Identity\Http\Resources\UserResource;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Symfony\Component\HttpFoundation\Response;

class AuthController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        return (new UserResource($this->loadIdentityRelations($request->user())))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function register(Request $request, CreateStudent $createStudent): JsonResponse
    {
        $user = $createStudent->create($request->only(['name', 'email', 'password', 'password_confirmation']));
        event(new Registered($user));

        return (new UserResource($user))->response()->setStatusCode(201);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        $user = User::query()->where('email', strtolower($data['email']))->first();
        if ($user && $user->is_active && in_array($user->role, ['student', 'mahasiswa'], true) && ! $user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }

        return response()->json(['message' => 'Jika akun memerlukan verifikasi, instruksi telah dikirim.'], 202);
    }

    public function verifyEmail(Request $request): Response
    {
        $user = User::query()->findOrFail($request->route('id'));
        abort_unless(
            URL::hasValidSignature($request)
            && hash_equals((string) $request->route('hash'), sha1($user->getEmailForVerification())),
            403,
            'Tautan verifikasi tidak valid atau sudah kedaluwarsa.',
        );
        if ($user->hasVerifiedEmail()) {
            return redirect()->to(rtrim(config('identity.frontend_url'), '/').'/verify-email?verified=1');
        }

        if ($user->markEmailAsVerified()) {
            $user->forceFill(['activated_at' => now()])->save();
            event(new Verified($user));
        }

        return redirect()->to(rtrim(config('identity.frontend_url'), '/').'/verify-email?verified=1');
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        Password::sendResetLink(['email' => strtolower($data['email'])]);

        return response()->json([
            'message' => 'Jika akun sesuai, instruksi pengaturan ulang telah dikirim.',
            'code' => 'password_reset_requested',
        ], 202);
    }

    public function resetPassword(Request $request, ResetPassword $resetPassword): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'confirmed', PasswordRule::defaults()],
        ]);
        $credentials = [
            ...$data,
            'email' => strtolower($data['email']),
        ];
        $status = Password::reset($credentials, function (User $user, string $password) use ($resetPassword, $credentials, $request): void {
            $resetPassword->reset($user, [
                ...$credentials,
                'password' => $password,
                'password_confirmation' => $request->input('password_confirmation'),
            ]);
        });

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'Token pengaturan ulang tidak valid atau sudah kedaluwarsa.',
                'code' => 'invalid_reset_token',
            ], 422);
        }

        return response()->json(['message' => 'Kata sandi berhasil diatur ulang.', 'code' => 'password_reset']);
    }

    public function changePassword(Request $request): Response
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', PasswordRule::defaults()],
        ]);
        /** @var User $user */
        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            return response()->json([
                'message' => 'Kata sandi saat ini tidak valid.',
                'code' => 'invalid_current_password',
            ], 422);
        }
        $sessionId = $request->session()->getId();
        DB::table('sessions')->where('user_id', $user->id)->where('id', '!=', $sessionId)->delete();
        $user->forceFill(['password' => Hash::make($data['password'])])->save();
        $request->session()->regenerate();

        return response()->noContent();
    }

    public function updateProfile(Request $request): JsonResponse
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

        return (new UserResource($this->loadIdentityRelations($user->fresh())))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    private function loadIdentityRelations(User $user): User
    {
        return $user->loadMissing([
            'organization',
            'studyProgram',
            'activePjAssignment.scheduleRequirement.course',
            'activePjAssignment.scheduleRequirement.studentClass',
            'activePjAssignment.scheduleRequirement.lecturer',
        ]);
    }
}
