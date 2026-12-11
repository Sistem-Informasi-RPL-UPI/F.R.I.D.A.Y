<?php

namespace App\Modules\ScheduleChanges\Http\Resources;

use App\Modules\ScheduleChanges\Models\ScheduleChange;
use App\Modules\ScheduleChanges\Services\RoomAvailabilityService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ScheduleChange */
class ScheduleChangeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $availability = app(RoomAvailabilityService::class);
        $requester = $this->relationLoaded('requester') ? $this->requester : null;
        $requesterProdi = $requester && $requester->relationLoaded('studyProgram') ? $requester->studyProgram : null;
        $reviewer = $this->relationLoaded('reviewer') ? $this->reviewer : null;
        $hostPj = $this->relationLoaded('hostPj') ? $this->hostPj : null;
        $targetRoom = $this->relationLoaded('targetRoom') ? $this->targetRoom : null;
        $targetBuilding = $targetRoom && $targetRoom->relationLoaded('building') ? $targetRoom->building : null;

        $entry = $this->relationLoaded('scheduleEntry') ? $this->scheduleEntry : null;
        $scheduleRun = $entry && $entry->relationLoaded('scheduleRun') ? $entry->scheduleRun : null;
        $origRoom = $entry && $entry->relationLoaded('room') ? $entry->room : null;
        $origBuilding = $origRoom && $origRoom->relationLoaded('building') ? $origRoom->building : null;

        $originalSlot = null;
        if ($entry !== null && $entry->relationLoaded('timeSlot') && $entry->timeSlot !== null) {
            $origRange = $availability->resolveEntryTimeRange($entry);
            $originalSlot = [
                'room' => $origRoom ? [
                    'id' => $origRoom->id,
                    'code' => $origRoom->code,
                    'short_code' => $origRoom->short_code,
                    'name' => $origRoom->name,
                    'floor' => $origRoom->floor,
                    'building_code' => $origBuilding?->code,
                    'building_name' => $origBuilding?->name,
                ] : null,
                'day_of_week' => $entry->day_of_week,
                'day_name' => RoomAvailabilityService::DAY_NAMES[$entry->day_of_week] ?? (string) $entry->day_of_week,
                'start_time' => $availability->formatShortTime($origRange['start_time']),
                'end_time' => $availability->formatShortTime($origRange['end_time']),
                'duration_slots' => $entry->duration_slots,
            ];
        }

        $requirement = $this->relationLoaded('scheduleRequirement') ? $this->scheduleRequirement : null;
        $course = $requirement && $requirement->relationLoaded('course') ? $requirement->course : null;
        $courseProdi = $course && $course->relationLoaded('studyProgram') ? $course->studyProgram : null;
        $lecturer = $requirement && $requirement->relationLoaded('lecturer') ? $requirement->lecturer : null;
        $studentClass = $requirement && $requirement->relationLoaded('studentClass') ? $requirement->studentClass : null;

        $mergeTargetEntry = $this->relationLoaded('mergeTargetEntry') ? $this->mergeTargetEntry : null;
        $mergeTargetReq = $mergeTargetEntry && $mergeTargetEntry->relationLoaded('requirement') ? $mergeTargetEntry->requirement : null;
        $hostClass = $mergeTargetReq && $mergeTargetReq->relationLoaded('studentClass') ? $mergeTargetReq->studentClass : null;

        return [
            'id' => $this->id,
            'schedule_entry_id' => $this->schedule_entry_id,
            'schedule_requirement_id' => $this->schedule_requirement_id,
            'change_type' => $this->change_type,
            'status' => $this->status,
            'target_date' => $this->target_date?->toDateString(),
            'target_day_of_week' => $this->target_day_of_week,
            'target_day_name' => RoomAvailabilityService::DAY_NAMES[$this->target_day_of_week] ?? (string) $this->target_day_of_week,
            'target_start_time' => $availability->formatShortTime((string) $this->target_start_time),
            'target_end_time' => $availability->formatShortTime((string) $this->target_end_time),
            'time_input_mode' => $this->time_input_mode,
            'reason' => $this->reason,
            'notes' => $this->notes,
            'is_merge_request' => $this->is_merge_request,
            'merge_target_entry_id' => $this->merge_target_entry_id,
            'merge_target_change_id' => $this->merge_target_change_id,
            'host_pj_user_id' => $this->host_pj_user_id,
            'host_pj_status' => $this->host_pj_status,
            'host_pj_responded_at' => $this->host_pj_responded_at?->toIso8601String(),
            'host_pj_rejection_reason' => $this->host_pj_rejection_reason,
            'effective_from' => $this->effective_from?->toDateString(),
            'effective_until' => $this->effective_until?->toDateString(),
            'rejection_reason' => $this->rejection_reason,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'midpoint_reminded_at' => $this->midpoint_reminded_at?->toIso8601String(),
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'is_from_archived_run' => $scheduleRun !== null && $scheduleRun->status === 'archived',
            'requester' => $requester ? [
                'id' => $requester->id,
                'name' => $requester->name,
                'email' => $requester->email,
                'nim_nip' => $requester->nim_nip,
                'study_program' => $requesterProdi ? [
                    'id' => $requesterProdi->id,
                    'code' => $requesterProdi->code,
                    'name' => $requesterProdi->name,
                ] : null,
            ] : null,
            'host_pj' => $hostPj ? [
                'id' => $hostPj->id,
                'name' => $hostPj->name,
                'nim_nip' => $hostPj->nim_nip,
            ] : null,
            'target_room' => $targetRoom ? [
                'id' => $targetRoom->id,
                'building_id' => $targetRoom->building_id,
                'building_code' => $targetBuilding?->code,
                'building_name' => $targetBuilding?->name,
                'code' => $targetRoom->code,
                'short_code' => $targetRoom->short_code,
                'name' => $targetRoom->name,
                'floor' => $targetRoom->floor,
                'capacity' => $targetRoom->capacity,
                'room_type' => $targetRoom->room_type,
            ] : null,
            'original_slot' => $originalSlot,
            'course' => $course ? [
                'id' => $course->id,
                'code' => $course->code,
                'name' => $course->name,
                'sks' => $course->sks,
                'study_program' => $courseProdi ? [
                    'id' => $courseProdi->id,
                    'code' => $courseProdi->code,
                    'name' => $courseProdi->name,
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
            'host_class' => $hostClass ? [
                'id' => $hostClass->id,
                'name' => $hostClass->name,
                'student_count' => $hostClass->student_count,
            ] : null,
            'reviewer' => $reviewer ? [
                'id' => $reviewer->id,
                'name' => $reviewer->name,
            ] : null,
        ];
    }
}
