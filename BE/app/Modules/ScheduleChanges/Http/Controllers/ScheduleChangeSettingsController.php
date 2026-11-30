<?php

namespace App\Modules\ScheduleChanges\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\ScheduleChanges\Http\Requests\UpdateScheduleChangeSettingsRequest;
use App\Modules\ScheduleChanges\Models\SystemSetting;
use Illuminate\Http\JsonResponse;

class ScheduleChangeSettingsController extends Controller
{
    public function show(): JsonResponse
    {
        $setting = SystemSetting::query()
            ->with('updatedBy:id,name')
            ->where('key', SystemSetting::KEY_APPROVAL_DEADLINE_BUSINESS_DAYS)
            ->first();

        return response()->json([
            'data' => [
                'approval_deadline_business_days' => SystemSetting::getApprovalDeadlineBusinessDays(),
                'updated_at' => $setting?->updated_at?->toIso8601String(),
                'updated_by' => $setting?->updatedBy ? [
                    'id' => $setting->updatedBy->id,
                    'name' => $setting->updatedBy->name,
                ] : null,
            ],
        ]);
    }

    public function update(UpdateScheduleChangeSettingsRequest $request): JsonResponse
    {
        $days = (int) $request->validated('approval_deadline_business_days');

        $setting = SystemSetting::setApprovalDeadlineBusinessDays($days, $request->user()->id)
            ->load('updatedBy:id,name');

        return response()->json([
            'data' => [
                'approval_deadline_business_days' => (int) $setting->value,
                'updated_at' => $setting->updated_at?->toIso8601String(),
                'updated_by' => $setting->updatedBy ? [
                    'id' => $setting->updatedBy->id,
                    'name' => $setting->updatedBy->name,
                ] : null,
            ],
        ]);
    }
}
