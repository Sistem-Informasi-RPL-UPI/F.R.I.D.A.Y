<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Academic\Models\StudyProgram;
use App\Modules\Identity\Actions\ResetPassword;
use App\Modules\Identity\Http\Resources\UserResource;
use App\Modules\Identity\Models\UniversityDomain;
use App\Modules\Identity\Services\ProfileMediaService;
use App\Modules\MataKuliah\Models\MataKuliah;
use App\Modules\ScheduleChanges\Models\PjAssignment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'token' => ['nullable', 'string', 'regex:/^[A-HJ-NP-Z2-9]{8}$/i'],
        ], [
            'email.required' => 'Email universitas wajib diisi.',
            'email.email' => 'Masukkan alamat email universitas yang valid.',
            'token.regex' => 'Token mata kuliah harus terdiri dari 8 karakter yang valid.',
        ]);
        $email = strtolower(trim($data['email']));
        $rawToken = isset($data['token']) ? trim((string) $data['token']) : '';
        $token = $rawToken !== '' ? strtoupper($rawToken) : '';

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
            if ($token === '') {
                $existingUser = User::query()->where('email', $email)->lockForUpdate()->first();
                if ($existingUser !== null) {
                    if (
                        ! $existingUser->is_active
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

                    return [
                        'status' => 202,
                        'should_send_link' => true,
                        'body' => [
                            'message' => 'Tautan aktivasi telah dikirim ke email Anda.',
                            'course' => null,
                        ],
                    ];
                }

                User::query()->create([
                    'name' => strstr($email, '@', true) ?: 'Mahasiswa',
                    'email' => $email,
                    'password' => Hash::make(str()->random(64)),
                    'role' => 'student',
                    'is_active' => true,
                ]);

                return [
                    'status' => 202,
                    'should_send_link' => true,
                    'body' => [
                        'message' => 'Tautan aktivasi telah dikirim ke email Anda.',
                        'course' => null,
                    ],
                ];
            }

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
                            'message' => 'Tautan aktivasi telah dikirim ke email Anda.',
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

            $existingUser = User::query()->where('email', $email)->lockForUpdate()->first();
            if ($existingUser !== null) {
                if (
                    ! $existingUser->is_active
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
                    'message' => 'Tautan aktivasi telah dikirim ke email Anda.',
                    'course' => $coursePayload,
                ],
            ];
        }, attempts: 3);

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
            'password' => ['required', 'string', PasswordRule::defaults()],
            'password_confirmation' => ['required', 'string', 'same:password'],
        ], [
            'token.required' => 'Tautan pengaturan ulang tidak lengkap. Minta tautan baru.',
            'token.string' => 'Tautan pengaturan ulang tidak valid. Minta tautan baru.',
            'email.required' => 'Email pada tautan pengaturan ulang tidak ditemukan. Minta tautan baru.',
            'email.email' => 'Email pada tautan pengaturan ulang tidak valid. Minta tautan baru.',
            'password.min' => 'Kata sandi minimal 8 karakter.',
            'password.numbers' => 'Kata sandi harus mengandung minimal 1 angka.',
            'password.regex' => 'Kata sandi hanya boleh mengandung huruf dan angka.',
            'password_confirmation.required' => 'Konfirmasi kata sandi wajib diisi.',
            'password_confirmation.same' => 'Konfirmasi kata sandi tidak sama.',
        ]);
        $credentials = [
            ...$data,
            'email' => strtolower($data['email']),
        ];
        $status = Password::reset($credentials, function (User $user, string $password) use ($resetPassword, $credentials): void {
            $resetPassword->reset($user, [
                ...$credentials,
                'password' => $password,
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
        ], [
            'password.min' => 'Kata sandi minimal 8 karakter.',
            'password.numbers' => 'Kata sandi harus mengandung minimal 1 angka.',
            'password.regex' => 'Kata sandi hanya boleh mengandung huruf dan angka.',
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

    public function showMedia(string $type, string $filename): StreamedResponse
    {
        if (! in_array($type, ProfileMediaService::ALLOWED_TYPES, true) || ! ProfileMediaService::isValidFilename($filename)) {
            abort(404);
        }

        $path = "{$type}/{$filename}";
        if (! Storage::disk(ProfileMediaService::DISK)->exists($path)) {
            abort(404);
        }

        return Storage::disk(ProfileMediaService::DISK)->response($path, null, [
            'Cache-Control' => 'public, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function studyPrograms(): JsonResponse
    {
        return response()->json([
            'data' => StudyProgram::query()
                ->orderBy('name')
                ->get(['id', 'code', 'name', 'degree']),
        ]);
    }

    public function updateProfile(Request $request, ProfileMediaService $mediaService): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $isCompletingProfile = $user->profile_completed_at === null;

        foreach (['nim_nip', 'phone', 'gender', 'birth_date', 'address', 'study_program_id', 'semester'] as $nullableField) {
            if ($request->has($nullableField) && is_string($request->input($nullableField))) {
                $trimmed = trim($request->input($nullableField));
                $request->merge([$nullableField => $trimmed === '' ? null : $trimmed]);
            }
        }

        if ($request->has('organization') && is_array($request->input('organization'))) {
            $orgInput = $request->input('organization');
            foreach (['faculty', 'contact_email', 'contact_phone', 'logo_url'] as $nullableOrgField) {
                if (array_key_exists($nullableOrgField, $orgInput) && is_string($orgInput[$nullableOrgField])) {
                    $trimmedOrgValue = trim($orgInput[$nullableOrgField]);
                    $orgInput[$nullableOrgField] = $trimmedOrgValue === '' ? null : $trimmedOrgValue;
                }
            }
            $request->merge(['organization' => $orgInput]);
        }

        $validationMessages = [
            'nim_nip.required' => 'NIM wajib diisi untuk akun PJ Mata Kuliah.',
            'nim_nip.unique' => 'NIM/NIP sudah terdaftar.',
            'study_program_id.required' => 'Program studi wajib dipilih.',
            'semester.required' => 'Semester wajib dipilih.',
            'semester.integer' => 'Semester harus berupa angka 1 sampai 8.',
            'semester.min' => 'Semester minimal 1.',
            'semester.max' => 'Semester maksimal 8.',
            'gender.required' => 'Jenis kelamin wajib dipilih.',
            'birth_date.required' => 'Tanggal lahir wajib diisi.',
            'phone.required' => $user->hasRole('organization')
                ? 'Nomor telepon/WhatsApp wajib diisi untuk akun Organisasi.'
                : 'Nomor telepon/WhatsApp wajib diisi.',
            'phone.min' => 'Nomor telepon/WhatsApp minimal 8 digit.',
            'address.required' => 'Alamat domisili wajib diisi.',
            'avatar.required' => 'Foto profil wajib diunggah.',
            'gender.in' => 'Jenis kelamin harus Laki-laki (L) atau Perempuan (P).',
            'birth_date.before_or_equal' => 'Tanggal lahir tidak boleh melebihi hari ini.',
            'avatar.min' => 'Ukuran foto profil minimal 150 KB.',
            'avatar.max' => 'Ukuran foto profil maksimal 1 MB.',
            'organization_logo.min' => 'Ukuran logo organisasi minimal 150 KB.',
            'organization_logo.max' => 'Ukuran logo organisasi maksimal 1 MB.',
        ];

        $isAcademicIdentityLocked = ! $isCompletingProfile
            && $user->hasRole('student')
            && $user->hasApprovedPjAssignment();

        $newlyStoredPaths = [];
        $pathsToDeleteAfterCommit = [];

        if ($user->isPjMataKuliah() && ! $isCompletingProfile) {
            $validated = $request->validate([
                'phone' => ['nullable', 'string', 'max:24'],
                'study_program_id' => ['nullable', 'integer', 'exists:study_programs,id'],
                'semester' => ['nullable', 'integer', 'min:1', 'max:8'],
                'gender' => ['nullable', Rule::in(['L', 'P'])],
                'birth_date' => ['nullable', 'date', 'before_or_equal:today'],
                'address' => ['nullable', 'string', 'max:500'],
                'avatar' => ProfileMediaService::imageValidationRules(),
                'remove_avatar' => ['sometimes', 'boolean'],
            ], $validationMessages);

            if ($isAcademicIdentityLocked) {
                $this->ensureAcademicIdentityNotChangedWhenLocked($user, $validated);
            }

            $userAttributes = [];
            $updatableFields = $isAcademicIdentityLocked
                ? ['phone', 'gender', 'birth_date', 'address']
                : ['phone', 'study_program_id', 'semester', 'gender', 'birth_date', 'address'];
            foreach ($updatableFields as $field) {
                if (array_key_exists($field, $validated)) {
                    $userAttributes[$field] = $validated[$field];
                }
            }

            if ($request->hasFile('avatar')) {
                $storedAvatarPath = $mediaService->storeImage($request->file('avatar'), 'avatars');
                $newlyStoredPaths[] = $storedAvatarPath;
                $userAttributes['avatar_path'] = $storedAvatarPath;
                if ($user->avatar_path !== null) {
                    $pathsToDeleteAfterCommit[] = $user->avatar_path;
                }
            } elseif ($request->boolean('remove_avatar') && $user->avatar_path !== null) {
                $userAttributes['avatar_path'] = null;
                $pathsToDeleteAfterCommit[] = $user->avatar_path;
            }

            try {
                if ($userAttributes !== []) {
                    $user->update($userAttributes);
                }
            } catch (Throwable $exception) {
                foreach ($newlyStoredPaths as $storedPath) {
                    $mediaService->deleteIfExists($storedPath);
                }
                throw $exception;
            }
        } else {
            $rules = [
                'name' => [$isCompletingProfile ? 'required' : 'sometimes', 'string', 'max:255'],
                'phone' => ['nullable', 'string', 'max:24'],
                'gender' => ['nullable', Rule::in(['L', 'P'])],
                'birth_date' => ['nullable', 'date', 'before_or_equal:today'],
                'address' => ['nullable', 'string', 'max:500'],
                'avatar' => ProfileMediaService::imageValidationRules(),
                'remove_avatar' => ['sometimes', 'boolean'],
            ];

            $isCompletingStudentProfile = $isCompletingProfile && ($user->hasRole('student') || $user->hasRole('pj_mata_kuliah'));

            if ($isCompletingStudentProfile) {
                $rules['nim_nip'] = [
                    'required',
                    'string',
                    'max:32',
                    Rule::unique('users', 'nim_nip')->withoutTrashed()->ignore($user->id),
                ];
                $rules['study_program_id'] = ['required', 'integer', 'exists:study_programs,id'];
                $rules['semester'] = ['required', 'integer', 'min:1', 'max:8'];
                $rules['gender'] = ['required', Rule::in(['L', 'P'])];
                $rules['birth_date'] = ['required', 'date', 'before_or_equal:today'];
                $rules['phone'] = ['required', 'string', 'min:8', 'max:24'];
                $rules['address'] = ['required', 'string', 'max:500'];

                if ($user->avatar_path === null || $request->boolean('remove_avatar')) {
                    $avatarRules = array_values(array_filter(
                        ProfileMediaService::imageValidationRules(),
                        static fn (mixed $rule): bool => $rule !== 'nullable',
                    ));
                    $rules['avatar'] = array_merge(['required'], $avatarRules);
                }
            } elseif ($user->hasRole('student')) {
                $rules['nim_nip'] = [
                    $isCompletingProfile ? 'required' : 'sometimes',
                    'nullable',
                    'string',
                    'max:32',
                    Rule::unique('users', 'nim_nip')->withoutTrashed()->ignore($user->id),
                ];
                $rules['study_program_id'] = ['nullable', 'integer', 'exists:study_programs,id'];
                $rules['semester'] = ['nullable', 'integer', 'min:1', 'max:8'];
            } elseif (! $user->hasRole('organization')) {
                $rules['nim_nip'] = [
                    'sometimes',
                    'nullable',
                    'string',
                    'max:32',
                    Rule::unique('users', 'nim_nip')->withoutTrashed()->ignore($user->id),
                ];
            }

            if ($user->hasRole('organization')) {
                if ($isCompletingProfile) {
                    $rules['phone'] = ['required', 'string', 'min:8', 'max:24'];
                }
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
                $rules['organization_logo'] = ProfileMediaService::imageValidationRules();
                $rules['remove_organization_logo'] = ['sometimes', 'boolean'];
            }

            $validated = $request->validate($rules, $validationMessages);

            if ($isAcademicIdentityLocked) {
                $this->ensureAcademicIdentityNotChangedWhenLocked($user, $validated);
            }

            $storedAvatarPath = null;
            if ($request->hasFile('avatar')) {
                $storedAvatarPath = $mediaService->storeImage($request->file('avatar'), 'avatars');
                $newlyStoredPaths[] = $storedAvatarPath;
            }

            $storedOrgLogoPath = null;
            if ($user->hasRole('organization') && $request->hasFile('organization_logo')) {
                $storedOrgLogoPath = $mediaService->storeImage($request->file('organization_logo'), 'organization-logos');
                $newlyStoredPaths[] = $storedOrgLogoPath;
            }

            $oldAvatarPath = $user->avatar_path;
            $oldOrgLogoPath = $user->organization?->logo_path;

            try {
                DB::transaction(function () use (
                    $user,
                    $validated,
                    $isCompletingProfile,
                    $request,
                    $storedAvatarPath,
                    $storedOrgLogoPath,
                    $oldAvatarPath,
                    $oldOrgLogoPath,
                    $isAcademicIdentityLocked,
                    &$pathsToDeleteAfterCommit,
                ): void {
                    $userAttributes = [];
                    if (array_key_exists('name', $validated)) {
                        $userAttributes['name'] = trim($validated['name']);
                    }
                    $updatableFields = $isAcademicIdentityLocked
                        ? ['phone', 'nim_nip', 'gender', 'birth_date', 'address']
                        : ['phone', 'nim_nip', 'study_program_id', 'semester', 'gender', 'birth_date', 'address'];
                    foreach ($updatableFields as $field) {
                        if (array_key_exists($field, $validated)) {
                            $userAttributes[$field] = $validated[$field];
                        }
                    }
                    if ($storedAvatarPath !== null) {
                        $userAttributes['avatar_path'] = $storedAvatarPath;
                        if ($oldAvatarPath !== null) {
                            $pathsToDeleteAfterCommit[] = $oldAvatarPath;
                        }
                    } elseif ($request->boolean('remove_avatar') && $oldAvatarPath !== null) {
                        $userAttributes['avatar_path'] = null;
                        $pathsToDeleteAfterCommit[] = $oldAvatarPath;
                    }
                    if ($isCompletingProfile) {
                        $userAttributes['profile_completed_at'] = now();
                    }

                    if ($userAttributes !== []) {
                        $user->update($userAttributes);
                    }

                    if ($user->hasRole('organization')) {
                        $orgData = $validated['organization'] ?? [];
                        if ($storedOrgLogoPath !== null) {
                            $orgData['logo_path'] = $storedOrgLogoPath;
                            $orgData['logo_url'] = null;
                            if ($oldOrgLogoPath !== null) {
                                $pathsToDeleteAfterCommit[] = $oldOrgLogoPath;
                            }
                        } elseif ($request->boolean('remove_organization_logo')) {
                            $orgData['logo_path'] = null;
                            $orgData['logo_url'] = null;
                            if ($oldOrgLogoPath !== null) {
                                $pathsToDeleteAfterCommit[] = $oldOrgLogoPath;
                            }
                        }

                        if ($orgData !== []) {
                            $user->organization()->updateOrCreate(
                                ['user_id' => $user->id],
                                $orgData,
                            );
                        }
                    }
                });
            } catch (Throwable $exception) {
                foreach ($newlyStoredPaths as $storedPath) {
                    $mediaService->deleteIfExists($storedPath);
                }
                throw $exception;
            }
        }

        foreach ($pathsToDeleteAfterCommit as $oldPath) {
            $mediaService->deleteIfExists($oldPath);
        }

        return (new UserResource($this->loadIdentityRelations($user->fresh())))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    private function loadIdentityRelations(User $user): User
    {
        return $user->load([
            'organization',
            'studyProgram',
            'activePjAssignment.scheduleRequirement.course.studyProgram',
            'activePjAssignment.scheduleRequirement.studentClass',
            'activePjAssignment.scheduleRequirement.lecturer',
            'activePjAssignment.mataKuliah',
            'approvedPjAssignments.scheduleRequirement.course.studyProgram',
            'approvedPjAssignments.scheduleRequirement.studentClass',
            'approvedPjAssignments.scheduleRequirement.lecturer',
            'approvedPjAssignments.mataKuliah',
        ]);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function ensureAcademicIdentityNotChangedWhenLocked(User $user, array $validated): void
    {
        $errors = [];

        if (array_key_exists('study_program_id', $validated)) {
            $incomingStudyProgramId = $validated['study_program_id'] !== null ? (int) $validated['study_program_id'] : null;
            $currentStudyProgramId = $user->study_program_id !== null ? (int) $user->study_program_id : null;
            if ($incomingStudyProgramId !== $currentStudyProgramId) {
                $errors['study_program_id'] = [
                    'Program studi tidak dapat diubah karena Anda sudah memiliki penugasan PJ Mata Kuliah aktif.',
                ];
            }
        }

        if (array_key_exists('semester', $validated)) {
            $incomingSemester = $validated['semester'] !== null ? (int) $validated['semester'] : null;
            $currentSemester = $user->semester !== null ? (int) $user->semester : null;
            if ($incomingSemester !== $currentSemester) {
                $errors['semester'] = [
                    'Semester tidak dapat diubah karena Anda sudah memiliki penugasan PJ Mata Kuliah aktif.',
                ];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
