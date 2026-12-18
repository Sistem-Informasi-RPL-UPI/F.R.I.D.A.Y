<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Identity\Http\Resources\UserResource;
use App\Modules\Identity\Models\AuditLog;
use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rule;

class AccountController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', User::class);
        $filters = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'role' => ['sometimes', Rule::in(['student', 'organization', 'sarpras', 'arsip', 'super_admin'])],
            'search' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);
        $perPage = (int) ($filters['per_page'] ?? 25);
        $query = User::query()
            ->with([
                'organization',
                'studyProgram',
                'activePjAssignment.scheduleRequirement.course',
                'activePjAssignment.scheduleRequirement.studentClass',
                'activePjAssignment.scheduleRequirement.lecturer',
                'activePjAssignment.mataKuliah',
                'approvedPjAssignments.scheduleRequirement.course',
                'approvedPjAssignments.scheduleRequirement.studentClass',
                'approvedPjAssignments.scheduleRequirement.lecturer',
                'approvedPjAssignments.mataKuliah',
            ])
            ->orderBy('id');

        if (! empty($filters['role'])) {
            $query->where('role', $filters['role']);
        }

        $search = isset($filters['search']) ? trim($filters['search']) : '';
        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $query->where(function (Builder $sub) use ($like): void {
                $sub->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('nim_nip', 'like', $like)
                    ->orWhereHas('organization', function (Builder $org) use ($like): void {
                        $org->where('code', 'like', $like)
                            ->orWhere('name', 'like', $like);
                    })
                    ->orWhereHas('approvedPjAssignments.mataKuliah', function (Builder $mk) use ($like): void {
                        $mk->where('kode', 'like', $like)
                            ->orWhere('nama', 'like', $like)
                            ->orWhere('kelas', 'like', $like);
                    })
                    ->orWhereHas('approvedPjAssignments.scheduleRequirement.course', function (Builder $course) use ($like): void {
                        $course->where('code', 'like', $like)
                            ->orWhere('name', 'like', $like);
                    });
            });
        }

        return UserResource::collection($query->paginate($perPage))->response();
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', User::class);
        $rawNimNip = $request->input('nim_nip');
        if (is_string($rawNimNip)) {
            $trimmedNimNip = trim($rawNimNip);
            $request->merge(['nim_nip' => $trimmedNimNip === '' ? null : $trimmedNimNip]);
        }

        $data = $request->validate([
            'name' => [
                Rule::requiredIf(fn (): bool => $request->input('role') !== 'student'),
                'nullable',
                'string',
                'max:255',
            ],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->withoutTrashed()],
            'role' => ['required', Rule::in(['student', 'organization', 'sarpras', 'arsip', 'super_admin'])],
            'nim_nip' => [
                'nullable',
                'string',
                'max:32',
                Rule::unique('users', 'nim_nip')->withoutTrashed(),
            ],
            'phone' => ['nullable', 'string', 'max:24'],
            'organization' => ['required_if:role,organization', 'array'],
            'organization.code' => ['required_if:role,organization', 'string', 'max:64', 'unique:organizations,code'],
            'organization.name' => ['required_if:role,organization', 'string', 'max:255', 'unique:organizations,name'],
            'organization.faculty' => ['nullable', 'string', 'max:255'],
            'organization.logo_url' => ['nullable', 'url', 'max:2048'],
            'organization.contact_email' => ['nullable', 'email', 'max:255'],
            'organization.contact_phone' => ['nullable', 'string', 'max:24'],
        ], [
            'nim_nip.unique' => 'NIM/NIP sudah terdaftar.',
        ]);
        if ($data['role'] === 'student' && ! UniversityDomain::allows(strtolower($data['email']))) {
            return response()->json([
                'message' => 'Email mahasiswa harus menggunakan domain universitas yang diizinkan.',
                'code' => 'university_domain_not_allowed',
                'errors' => ['email' => ['Domain email belum diizinkan.']],
            ], 422);
        }
        $normalizedEmail = strtolower($data['email']);
        $trimmedName = isset($data['name']) ? trim($data['name']) : '';
        $nimNip = $data['role'] === 'organization' ? null : ($data['nim_nip'] ?? null);
        $hasOrganization = $data['role'] === 'organization' && ! empty($data['organization']);
        $isStudentPendingProfile = $data['role'] === 'student' && ($trimmedName === '' || $nimNip === null || $nimNip === '');
        $resolvedName = $trimmedName !== '' ? $trimmedName : (explode('@', $normalizedEmail)[0] ?: 'Pengguna Baru');

        $user = DB::transaction(function () use ($data, $normalizedEmail, $resolvedName, $nimNip, $hasOrganization, $isStudentPendingProfile, $request): User {
            $user = User::query()->create([
                'name' => $resolvedName,
                'email' => $normalizedEmail,
                'password' => Hash::make(str()->random(64)),
                'role' => $data['role'],
                'nim_nip' => $nimNip,
                'phone' => $data['phone'] ?? null,
                'is_active' => true,
                'activated_at' => null,
                'profile_completed_at' => $isStudentPendingProfile ? null : now(),
            ]);
            if ($hasOrganization) {
                $user->organization()->create($data['organization']);
            }
            AuditLog::query()->create([
                'actor_id' => $request->user()->id,
                'subject_id' => $user->id,
                'action' => 'account.created',
                'changes' => ['role' => $data['role']],
            ]);

            return $user;
        });
        Password::sendResetLink(['email' => $user->email]);

        return (new UserResource($user->load('organization')))->response()->setStatusCode(201);
    }

    public function update(Request $request, User $user): UserResource|JsonResponse
    {
        Gate::authorize('update', $user);
        if ($request->has('nim_nip') && is_string($request->input('nim_nip'))) {
            $trimmedNimNip = trim($request->input('nim_nip'));
            $request->merge(['nim_nip' => $trimmedNimNip === '' ? null : $trimmedNimNip]);
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->withoutTrashed()->ignore($user->id)],
            'role' => ['sometimes', Rule::in(['student', 'organization', 'sarpras', 'arsip', 'super_admin'])],
            'nim_nip' => ['sometimes', 'nullable', 'string', 'max:32', Rule::unique('users', 'nim_nip')->withoutTrashed()->ignore($user->id)],
            'phone' => ['sometimes', 'nullable', 'string', 'max:24'],
            'organization' => ['sometimes', 'array'],
            'organization.code' => ['required_if:role,organization', 'string', 'max:64', Rule::unique('organizations', 'code')->ignore($user->organization?->id)],
            'organization.name' => ['required_if:role,organization', 'string', 'max:255', Rule::unique('organizations', 'name')->ignore($user->organization?->id)],
            'organization.faculty' => ['sometimes', 'nullable', 'string', 'max:255'],
            'organization.logo_url' => ['sometimes', 'nullable', 'url', 'max:2048'],
            'organization.contact_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'organization.contact_phone' => ['sometimes', 'nullable', 'string', 'max:24'],
        ]);
        if (isset($data['role']) && $user->id === $request->user()->id && $data['role'] !== $user->role) {
            return response()->json(['message' => 'Anda tidak dapat mengubah role sendiri.', 'code' => 'self_role_change_forbidden'], 403);
        }
        if ($user->role === 'super_admin' && isset($data['role']) && $data['role'] !== 'super_admin'
            && User::query()->where('role', 'super_admin')->where('is_active', true)->count() <= 1) {
            return response()->json(['message' => 'Setidaknya satu Admin Utama aktif harus tetap tersedia.', 'code' => 'last_super_admin'], 409);
        }
        $targetRole = $data['role'] ?? $user->role;
        $resultingNimNip = array_key_exists('nim_nip', $data) ? $data['nim_nip'] : $user->nim_nip;
        if ($targetRole === 'student' && ($resultingNimNip === null || trim((string) $resultingNimNip) === '')) {
            return response()->json([
                'message' => 'NIM wajib diisi untuk akun PJ Mata Kuliah.',
                'code' => 'nim_required',
                'errors' => ['nim_nip' => ['NIM wajib diisi untuk akun PJ Mata Kuliah.']],
            ], 422);
        }
        $targetEmail = strtolower($data['email'] ?? $user->email);
        if ($targetRole === 'student'
            && ($targetRole !== $user->role || $targetEmail !== $user->email)
            && ! UniversityDomain::allows($targetEmail)) {
            return response()->json([
                'message' => 'Email mahasiswa harus menggunakan domain universitas yang diizinkan.',
                'code' => 'university_domain_not_allowed',
                'errors' => ['email' => ['Domain email belum diizinkan.']],
            ], 422);
        }
        if (isset($data['role']) && $data['role'] !== $user->role && $data['role'] === 'organization' && ! $user->organization && ! isset($data['organization'])) {
            return response()->json([
                'message' => 'Data organisasi wajib diisi saat mengubah role menjadi Ormawa.',
                'code' => 'organization_details_required',
            ], 422);
        }
        $changes = [];
        if (isset($data['role']) && $data['role'] !== $user->role) {
            $changes['role'] = ['from' => $user->role, 'to' => $data['role']];
            if ($data['role'] === 'student') {
                $data['email_verified_at'] = null;
                $data['activated_at'] = null;
            } elseif ($user->role === 'student') {
                $data['activated_at'] = null;
            }
        }
        $emailChanged = array_key_exists('email', $data) && strtolower($data['email']) !== $user->email;
        if ($emailChanged) {
            $data['email'] = strtolower($data['email']);
            $changes['email_changed'] = true;
            $data['activated_at'] = null;
            if (in_array($user->role, ['student', 'mahasiswa'], true)) {
                $data['email_verified_at'] = null;
                $data['activated_at'] = null;
            }
        }
        if (array_diff(array_keys($data), ['email_verified_at', 'activated_at']) !== []) {
            $changes['fields'] = array_keys($data);
        }
        $previousRole = $user->role;
        $needsPasswordSetup = isset($data['role']) && $data['role'] !== $previousRole;
        DB::transaction(function () use ($user, $data, $changes, $request, $previousRole): void {
            $user->fill(collect($data)->except(['organization', 'email_verified_at'])->all());
            if (array_key_exists('email_verified_at', $data)) {
                $user->forceFill(['email_verified_at' => $data['email_verified_at']]);
            }
            $user->save();
            if (isset($data['organization']) && $user->role === 'organization') {
                $user->organization()->updateOrCreate([], $data['organization']);
            }
            if (isset($data['role']) && $data['role'] !== 'organization') {
                $user->organization()->delete();
            }
            if (isset($data['role']) && $data['role'] !== $previousRole) {
                DB::table('sessions')->where('user_id', $user->id)->delete();
            }
            if ($changes !== []) {
                AuditLog::query()->create([
                    'actor_id' => $request->user()->id,
                    'subject_id' => $user->id,
                    'action' => 'account.updated',
                    'changes' => $changes,
                ]);
            }
        });
        if ($needsPasswordSetup || $emailChanged) {
            Password::sendResetLink(['email' => $user->email]);
        }

        return new UserResource($user->fresh()->load('organization'));
    }

    public function activate(Request $request, User $user): JsonResponse
    {
        Gate::authorize('update', $user);
        $user->forceFill(['is_active' => true, 'activated_at' => null])->save();
        $status = Password::sendResetLink(['email' => $user->email]);
        AuditLog::query()->create([
            'actor_id' => $request->user()->id,
            'subject_id' => $user->id,
            'action' => 'account.activated',
            'changes' => ['is_active' => true],
        ]);

        return response()->json([
            'data' => (new UserResource($user->fresh()->load('organization')))->resolve(),
            'message' => $status === Password::RESET_LINK_SENT
                ? 'Instruksi pengaturan password dikirim ke alamat akun.'
                : 'Akun diaktifkan; pengaturan password dapat diminta ulang.',
        ]);
    }

    public function deactivate(Request $request, User $user): JsonResponse
    {
        Gate::authorize('update', $user);
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'Anda tidak dapat menonaktifkan akun sendiri.', 'code' => 'self_deactivation_forbidden'], 403);
        }
        if ($user->role === 'super_admin' && User::query()->where('role', 'super_admin')->where('is_active', true)->count() <= 1) {
            return response()->json(['message' => 'Setidaknya satu Admin Utama aktif harus tetap tersedia.', 'code' => 'last_super_admin'], 409);
        }
        DB::transaction(function () use ($user, $request): void {
            $user->forceFill(['is_active' => false])->save();
            DB::table('sessions')->where('user_id', $user->id)->delete();
            AuditLog::query()->create([
                'actor_id' => $request->user()->id,
                'subject_id' => $user->id,
                'action' => 'account.deactivated',
                'changes' => ['is_active' => false],
            ]);
        });

        return response()->json(['data' => (new UserResource($user->fresh()->load('organization')))->resolve()]);
    }

    public function destroy(Request $request, User $user): Response|JsonResponse
    {
        Gate::authorize('delete', $user);
        $actorId = $request->user()->id;
        if ($user->id === $actorId) {
            return response()->json(['message' => 'Anda tidak dapat menghapus akun sendiri.', 'code' => 'self_deletion_forbidden'], 403);
        }

        DB::transaction(function () use ($actorId, $user): void {
            $accounts = User::query()->whereKey([$actorId, $user->id])
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            $actor = $accounts->get($actorId);
            $target = $accounts->get($user->id);
            abort_unless($actor?->canUseAccount(), 403);
            abort_if($target === null, 404);
            Gate::forUser($actor)->authorize('delete', $target);

            $target->forceFill(['is_active' => false, 'remember_token' => null])->save();
            $target->delete();
            DB::table('sessions')->where('user_id', $target->id)->delete();
            Password::deleteToken($target);
            AuditLog::query()->create([
                'actor_id' => $actorId,
                'subject_id' => $target->id,
                'action' => 'account.deleted',
                'changes' => ['is_active' => false],
            ]);
        });

        return response()->noContent();
    }

    public function resendInvite(Request $request, User $user): JsonResponse
    {
        Gate::authorize('update', $user);
        if (! $user->is_active) {
            return response()->json([
                'message' => 'Aktifkan akun terlebih dahulu sebelum mengirim ulang tautan.',
                'code' => 'account_inactive',
            ], 422);
        }
        if ($user->activated_at !== null) {
            return response()->json([
                'message' => 'Akun ini sudah aktif dan tidak memerlukan tautan aktivasi ulang.',
                'code' => 'account_already_activated',
            ], 422);
        }

        Password::sendResetLink(['email' => $user->email]);

        AuditLog::query()->create([
            'actor_id' => $request->user()->id,
            'subject_id' => $user->id,
            'action' => 'account.invite_resent',
            'changes' => ['email' => $user->email],
        ]);

        return response()->json([
            'message' => 'Tautan aktivasi berhasil dikirim ulang.',
            'code' => 'invite_resent',
        ]);
    }
}
