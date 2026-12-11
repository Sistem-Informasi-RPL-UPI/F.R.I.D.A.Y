<?php

namespace App\Modules\Identity\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Identity\Models\AuditLog;
use App\Modules\Identity\Models\UniversityDomain;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class DomainController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('manageDomains', User::class);
        $domains = collect(config('identity.university_domains'))
            ->map(fn (string $domain): string => strtolower($domain))
            ->mapWithKeys(fn (string $domain): array => [$domain => [
                'id' => null,
                'domain' => $domain,
                'is_active' => true,
                'source' => 'environment',
            ]]);
        foreach (UniversityDomain::query()->orderBy('domain')->get() as $universityDomain) {
            $domains->put($universityDomain->domain, [
                'id' => $universityDomain->id,
                'domain' => $universityDomain->domain,
                'is_active' => $universityDomain->is_active,
                'source' => 'database',
            ]);
        }

        return response()->json(['data' => $domains->sortKeys()->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('manageDomains', User::class);
        $request->merge([
            'domain' => strtolower(trim((string) $request->input('domain'))),
        ]);
        $data = $request->validate(['domain' => ['required', 'string', 'lowercase', 'max:253', 'regex:/^(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/', 'unique:university_domains,domain']]);
        $domain = UniversityDomain::query()->create(['domain' => $data['domain'], 'is_active' => true]);
        AuditLog::query()->create([
            'actor_id' => $request->user()->id,
            'subject_id' => null,
            'action' => 'email_domain.created',
            'changes' => ['domain' => $domain->domain],
        ]);

        return response()->json(['data' => ['id' => $domain->id, 'domain' => $domain->domain, 'is_active' => $domain->is_active]], 201);
    }

    public function update(Request $request, string $universityDomain): JsonResponse
    {
        Gate::authorize('manageDomains', User::class);
        $data = $request->validate(['is_active' => ['required', 'boolean']]);
        $record = is_numeric($universityDomain)
            ? UniversityDomain::query()->findOrFail($universityDomain)
            : UniversityDomain::query()->firstOrCreate(
                ['domain' => strtolower($universityDomain)],
                ['is_active' => $data['is_active']],
            );
        $record->update($data);
        AuditLog::query()->create([
            'actor_id' => $request->user()->id,
            'subject_id' => null,
            'action' => 'email_domain.updated',
            'changes' => ['domain' => $record->domain, 'is_active' => $record->is_active],
        ]);

        return response()->json(['data' => ['id' => $record->id, 'domain' => $record->domain, 'is_active' => $record->is_active]]);
    }
}
