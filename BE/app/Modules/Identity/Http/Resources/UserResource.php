<?php

namespace App\Modules\Identity\Http\Resources;

use App\Models\User;
use App\Modules\Identity\Services\ProfileMediaService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $studyProgram = null;
        if ($this->relationLoaded('studyProgram') && $this->studyProgram !== null) {
            $studyProgram = [
                'id' => $this->studyProgram->id,
                'code' => $this->studyProgram->code,
                'name' => $this->studyProgram->name,
                'degree' => $this->studyProgram->degree,
            ];
        }

        $activePjAssignment = null;
        if ($this->relationLoaded('activePjAssignment') && $this->activePjAssignment !== null) {
            $activePjAssignment = $this->formatPjAssignment($this->activePjAssignment);
        }

        $activePjAssignments = [];
        if ($this->relationLoaded('approvedPjAssignments')) {
            $activePjAssignments = $this->approvedPjAssignments
                ->map(fn ($assignment): array => $this->formatPjAssignment($assignment))
                ->values()
                ->all();
        }
        if ($activePjAssignments === [] && $activePjAssignment !== null) {
            $activePjAssignments = [$activePjAssignment];
        }
        if ($activePjAssignment === null && $activePjAssignments !== []) {
            $activePjAssignment = $activePjAssignments[count($activePjAssignments) - 1];
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'nim_nip' => $this->nim_nip,
            'study_program_id' => $this->study_program_id,
            'study_program' => $studyProgram,
            'semester' => $this->semester !== null ? (int) $this->semester : null,
            'phone' => $this->phone,
            'avatar_url' => ProfileMediaService::publicUrl('avatars', $this->avatar_path),
            'gender' => $this->gender,
            'birth_date' => $this->birth_date?->format('Y-m-d'),
            'address' => $this->address,
            'is_active' => $this->is_active,
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'activated_at' => $this->activated_at?->toISOString(),
            'profile_completed_at' => $this->profile_completed_at?->toISOString(),
            'organization' => $this->relationLoaded('organization') && $this->organization ? [
                'id' => $this->organization->id,
                'code' => $this->organization->code,
                'name' => $this->organization->name,
                'faculty' => $this->organization->faculty,
                'logo_url' => $this->organization->logo_path
                    ? ProfileMediaService::publicUrl('organization-logos', $this->organization->logo_path)
                    : $this->organization->logo_url,
                'contact_email' => $this->organization->contact_email,
                'contact_phone' => $this->organization->contact_phone,
            ] : null,
            'active_pj_assignment' => $activePjAssignment,
            'active_pj_assignments' => $activePjAssignments,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPjAssignment(mixed $assignment): array
    {
        $requirement = $assignment->relationLoaded('scheduleRequirement') ? $assignment->scheduleRequirement : null;
        $course = $requirement && $requirement->relationLoaded('course') ? $requirement->course : null;
        $courseStudyProgram = $course && $course->relationLoaded('studyProgram') ? $course->studyProgram : null;
        $studentClass = $requirement && $requirement->relationLoaded('studentClass') ? $requirement->studentClass : null;
        $lecturer = $requirement && $requirement->relationLoaded('lecturer') ? $requirement->lecturer : null;
        $claimedCourse = $assignment->relationLoaded('mataKuliah') ? $assignment->mataKuliah : null;

        return [
            'id' => $assignment->id,
            'schedule_requirement_id' => $assignment->schedule_requirement_id,
            'mata_kuliah_id' => $claimedCourse?->id,
            'status' => $assignment->status,
            'rejection_reason' => $assignment->rejection_reason,
            'course_code' => $claimedCourse?->kode ?? $course?->code,
            'course_name' => $claimedCourse?->nama ?? $course?->name,
            'class_name' => $claimedCourse?->kelas ?? $studentClass?->name,
            'prodi' => $claimedCourse?->prodi ?? $courseStudyProgram?->code,
            'sks' => $claimedCourse?->sks !== null ? (int) $claimedCourse->sks : ($course?->sks !== null ? (int) $course->sks : null),
            'semester' => $claimedCourse?->semester,
            'lecturer_name' => $lecturer?->name,
            'lecturer_nip' => $lecturer?->nip,
        ];
    }
}
