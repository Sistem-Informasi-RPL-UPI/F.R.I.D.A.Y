<?php

namespace App\Modules\ScheduleChanges\Http\Resources;

use App\Modules\ScheduleChanges\Models\PjAssignment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin PjAssignment */
class PjAssignmentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $user = $this->relationLoaded('user') ? $this->user : null;
        $studyProgram = $user && $user->relationLoaded('studyProgram') ? $user->studyProgram : null;
        $requirement = $this->relationLoaded('scheduleRequirement') ? $this->scheduleRequirement : null;
        $period = $requirement && $requirement->relationLoaded('academicPeriod') ? $requirement->academicPeriod : null;
        $course = $requirement && $requirement->relationLoaded('course') ? $requirement->course : null;
        $courseStudyProgram = $course && $course->relationLoaded('studyProgram') ? $course->studyProgram : null;
        $lecturer = $requirement && $requirement->relationLoaded('lecturer') ? $requirement->lecturer : null;
        $studentClass = $requirement && $requirement->relationLoaded('studentClass') ? $requirement->studentClass : null;
        $reviewer = $this->relationLoaded('reviewer') ? $this->reviewer : null;
        $claimedCourse = $this->relationLoaded('mataKuliah') ? $this->mataKuliah : null;

        return [
            'id' => $this->id,
            'status' => $this->status,
            'notes' => $this->notes,
            'rejection_reason' => $this->rejection_reason,
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'mata_kuliah' => $claimedCourse ? [
                'id' => $claimedCourse->id,
                'code' => $claimedCourse->kode,
                'name' => $claimedCourse->nama,
                'class_name' => $claimedCourse->kelas,
            ] : null,
            'user' => $user ? [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'nim_nip' => $user->nim_nip,
                'study_program' => $studyProgram ? [
                    'id' => $studyProgram->id,
                    'code' => $studyProgram->code,
                    'name' => $studyProgram->name,
                ] : null,
            ] : null,
            'schedule_requirement' => $requirement ? [
                'id' => $requirement->id,
                'academic_period' => $period ? [
                    'id' => $period->id,
                    'code' => $period->code,
                    'name' => $period->name,
                ] : null,
                'course' => $course ? [
                    'id' => $course->id,
                    'code' => $course->code,
                    'name' => $course->name,
                    'sks' => $course->sks,
                    'study_program' => $courseStudyProgram ? [
                        'id' => $courseStudyProgram->id,
                        'code' => $courseStudyProgram->code,
                        'name' => $courseStudyProgram->name,
                    ] : null,
                ] : null,
                'lecturer' => $lecturer ? [
                    'id' => $lecturer->id,
                    'nip' => $lecturer->nip,
                    'name' => $lecturer->name,
                ] : null,
                'student_class' => $studentClass ? [
                    'id' => $studentClass->id,
                    'name' => $studentClass->name,
                    'student_count' => $studentClass->student_count,
                ] : null,
            ] : null,
            'reviewer' => $reviewer ? [
                'id' => $reviewer->id,
                'name' => $reviewer->name,
            ] : null,
        ];
    }
}
