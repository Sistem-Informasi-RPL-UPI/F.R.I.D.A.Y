<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Identity\Actions\ResetPassword;
use App\Modules\Identity\Http\Resources\UserResource;
use App\Modules\Identity\Models\UniversityDomain;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Symfony\Component\HttpFoundation\Response;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'token' => ['required', 'string', 'regex:/^[A-HJ-NP-Z2-9]{8}$/i'],
        ], [
            'email.required' => 'Email universitas wajib diisi.',
            'email.email' => 'Masukkan alamat email universitas yang valid.',
            'token.required' => 'Token mata kuliah wajib diisi.',
            'token.regex' => 'Token mata kuliah harus terdiri dari 8 karakter yang valid.',
        ]);
        $email = strtolower(trim($data['email']));
        $token = strtoupper(trim($data['token']));

        if (! UniversityDomain::allows($email)) {
            return response()->json([
                'message' => 'Gunakan email universitas yang diizinkan untuk mendaftar.',
                'code' => 'university_domain_not_allowed',
                'errors' => [
                    'email' => ['Gunakan email universitas yang diizinkan untuk mendaftar.'],
                ],
            ], 422);
        }

        /** @var array{status: int, should_send_link: bool, body: array<string, mixed>} $result */
        $result = DB::transaction(function () use ($email, $token): array {
            $course = MataKuliah::query()->where('pjmk_token', $token)->lockForUpdate()->first();
            if ($course === null) {
                return [
                    'status' => 422,
                    'should_send_link' => false,
                    'body' => [
                        'message' => 'Token mata kuliah tidak valid.',
                        'code' => 'invalid_course_token',
                        'errors' => [
                            'token' => ['Token mata kuliah tidak valid.'],
                        ],
                    ],
                ];
            }

            $coursePayload = [
                'id' => $course->id,
                'code' => $course->kode,
                'name' => $course->nama,
                'class_name' => $course->kelas,
            ];

            $activeAssignment = PjAssignment::query()
                ->with('user')
                ->where('mata_kuliah_id', $course->id)
                ->where('status', PjAssignment::STATUS_APPROVED)
                ->whereHas('user')
                ->lockForUpdate()
                ->first();

            if ($activeAssignment !== null) {
                $owner = $activeAssignment->user;
                if (
                    $owner !== null
                    && $owner->email === $email
                    && $owner->role === 'student'
                    && $owner->is_active
                    && $owner->activated_at === null
                ) {
                    return [
                        'status' => 202,
                        'should_send_link' => true,
                        'body' => [
                            'message' => 'Tautan aktivasi telah dikirim ke email universitas Anda.',
                            'course' => $coursePayload,
                        ],
                    ];
                }

                return [
                    'status' => 409,
                    'should_send_link' => false,
                    'body' => [
                        'message' => 'Kelas ini sudah memiliki PJ.',
                        'code' => 'requirement_already_assigned',
                        'errors' => [
                            'token' => ['Kelas ini sudah memiliki PJ.'],
                        ],
                    ],
                ];
            }

            $existingUser = User::withTrashed()->where('email', $email)->lockForUpdate()->first();
            if ($existingUser !== null) {
                if (
                    $existingUser->trashed()
                    || ! $existingUser->is_active
                    || $existingUser->role !== 'student'
                    || $existingUser->activated_at !== null
                ) {
                    return [
                        'status' => 409,
                        'should_send_link' => false,
                        'body' => [
                            'message' => 'Email ini sudah terdaftar. Silakan masuk dengan akun Anda.',
                            'code' => 'email_already_registered',
                            'errors' => [
                                'email' => ['Email ini sudah terdaftar. Silakan masuk dengan akun Anda.'],
                            ],
                        ],
                    ];
                }

                if ($existingUser->activePjAssignment()->exists()) {
                    return [
                        'status' => 409,
                        'should_send_link' => false,
                        'body' => [
                            'message' => 'Email ini sudah terdaftar sebagai PJ untuk kelas lain.',
                            'code' => 'pj_assignment_already_exists',
                            'errors' => [
                                'email' => ['Email ini sudah terdaftar sebagai PJ untuk kelas lain.'],
                            ],
                        ],
                    ];
                }

                $user = $existingUser;
            } else {
                $user = User::query()->create([
                    'name' => strstr($email, '@', true) ?: 'Mahasiswa',
                    'email' => $email,
                    'password' => Hash::make(str()->random(64)),
                    'role' => 'student',
                    'is_active' => true,
                ]);
            }

            $user->pjAssignments()->create([
                'mata_kuliah_id' => $course->id,
                'status' => PjAssignment::STATUS_APPROVED,
            ]);

            return [
                'status' => 202,
                'should_send_link' => true,
                'body' => [
                    'message' => 'Tautan aktivasi telah dikirim ke email universitas Anda.',
                    'course' => $coursePayload,
                ],
            ];
        });

        if ($result['should_send_link']) {
            Password::sendResetLink(['email' => $email]);
        }

        return response()->json($result['body'], $result['status']);
    }

    public function me(Request $request): JsonResponse
    {
        return (new UserResource($this->loadIdentityRelations($request->user())))
            ->response()
            ->header('Cache-Control', 'private, no-store');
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
        /** @var User $user */
        $user = $request->user();
        $isCompletingProfile = $user->profile_completed_at === null;

        if ($request->has('nim_nip') && is_string($request->input('nim_nip'))) {
            $trimmedNimNip = trim($request->input('nim_nip'));
            $request->merge(['nim_nip' => $trimmedNimNip === '' ? null : $trimmedNimNip]);
        }

        if ($user->isPjMataKuliah() && ! $isCompletingProfile) {
            $validated = $request->validate([
                'phone' => ['nullable', 'string', 'max:24'],
            ]);
            $user->update($validated);
        } else {
            $rules = [
                'name' => [$isCompletingProfile ? 'required' : 'sometimes', 'string', 'max:255'],
                'phone' => ['nullable', 'string', 'max:24'],
            ];

            if ($user->hasRole('student')) {
                $rules['nim_nip'] = [
                    $isCompletingProfile ? 'required' : 'sometimes',
                    'nullable',
                    'string',
                    'max:32',
                    Rule::unique('users', 'nim_nip')->ignore($user->id),
                ];
            } elseif (! $user->hasRole('organization')) {
                $rules['nim_nip'] = [
                    'sometimes',
                    'nullable',
                    'string',
                    'max:32',
                    Rule::unique('users', 'nim_nip')->ignore($user->id),
                ];
            }

            if ($user->hasRole('organization')) {
                $rules['organization'] = [$isCompletingProfile ? 'required' : 'sometimes', 'array'];
                $rules['organization.code'] = [
                    $isCompletingProfile ? 'required_with:organization' : 'sometimes',
                    'string',
                    'max:64',
                    Rule::unique('organizations', 'code')->ignore($user->organization?->id),
                ];
                $rules['organization.name'] = [
                    $isCompletingProfile ? 'required_with:organization' : 'sometimes',
                    'string',
                    'max:255',
                    Rule::unique('organizations', 'name')->ignore($user->organization?->id),
                ];
                $rules['organization.faculty'] = ['nullable', 'string', 'max:255'];
                $rules['organization.logo_url'] = ['nullable', 'url', 'max:2048'];
                $rules['organization.contact_email'] = ['nullable', 'email', 'max:255'];
                $rules['organization.contact_phone'] = ['nullable', 'string', 'max:24'];
            }

            $validated = $request->validate($rules, [
                'nim_nip.required' => 'NIM wajib diisi untuk akun PJ Mata Kuliah.',
                'nim_nip.unique' => 'NIM/NIP sudah terdaftar.',
            ]);

            DB::transaction(function () use ($user, $validated, $isCompletingProfile): void {
                $userAttributes = [];
                if (array_key_exists('name', $validated)) {
                    $userAttributes['name'] = trim($validated['name']);
                }
                if (array_key_exists('phone', $validated)) {
                    $userAttributes['phone'] = $validated['phone'];
                }
                if (array_key_exists('nim_nip', $validated)) {
                    $userAttributes['nim_nip'] = $validated['nim_nip'];
                }
                if ($isCompletingProfile) {
                    $userAttributes['profile_completed_at'] = now();
                }

                if ($userAttributes !== []) {
                    $user->update($userAttributes);
                }

                if ($user->hasRole('organization') && isset($validated['organization'])) {
                    $user->organization()->updateOrCreate(
                        ['user_id' => $user->id],
                        $validated['organization'],
                    );
                }
            });
        }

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
            'activePjAssignment.mataKuliah',
        ]);
    }
}
