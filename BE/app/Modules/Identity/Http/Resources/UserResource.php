<?php

namespace App\Modules\Identity\Http\Resources;

use App\Models\User;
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
            $assignment = $this->activePjAssignment;
            $requirement = $assignment->relationLoaded('scheduleRequirement') ? $assignment->scheduleRequirement : null;
            $course = $requirement && $requirement->relationLoaded('course') ? $requirement->course : null;
            $studentClass = $requirement && $requirement->relationLoaded('studentClass') ? $requirement->studentClass : null;
            $lecturer = $requirement && $requirement->relationLoaded('lecturer') ? $requirement->lecturer : null;

            $activePjAssignment = [
                'id' => $assignment->id,
                'schedule_requirement_id' => $assignment->schedule_requirement_id,
                'status' => $assignment->status,
                'rejection_reason' => $assignment->rejection_reason,
                'course_code' => $course?->code,
                'course_name' => $course?->name,
                'class_name' => $studentClass?->name,
                'lecturer_name' => $lecturer?->name,
                'lecturer_nip' => $lecturer?->nip,
            ];
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'nim_nip' => $this->nim_nip,
            'study_program_id' => $this->study_program_id,
            'study_program' => $studyProgram,
            'phone' => $this->phone,
            'is_active' => $this->is_active,
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'activated_at' => $this->activated_at?->toISOString(),
            'profile_completed_at' => $this->profile_completed_at?->toISOString(),
            'organization' => $this->relationLoaded('organization') && $this->organization ? [
                'id' => $this->organization->id,
                'code' => $this->organization->code,
                'name' => $this->organization->name,
                'faculty' => $this->organization->faculty,
                'logo_url' => $this->organization->logo_url,
                'contact_email' => $this->organization->contact_email,
                'contact_phone' => $this->organization->contact_phone,
            ] : null,
            'active_pj_assignment' => $activePjAssignment,
        ];
    }
}
