<?php

namespace App\Modules\Loans\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Loans\Http\Requests\UpdateRoomLoanSettingsRequest;
use App\Modules\ScheduleChanges\Models\SystemSetting;
use Illuminate\Http\JsonResponse;

class RoomLoanSettingsController extends Controller
{
    public function show(): JsonResponse
    {
        $latest = SystemSetting::query()
            ->with('updatedBy:id,name')
            ->whereIn('key', [
                SystemSetting::KEY_ORG_ADMIN_REVIEW_DEADLINE_DAYS,
                SystemSetting::KEY_ORG_REVISION_DEADLINE_DAYS,
                SystemSetting::KEY_ORG_SIK_DEADLINE_DAYS,
            ])
            ->orderByDesc('updated_at')
            ->first();

        return response()->json([
            'data' => [
                'admin_review_deadline_business_days' => SystemSetting::getOrgAdminReviewDeadlineBusinessDays(),
                'revision_deadline_business_days' => SystemSetting::getOrgRevisionDeadlineBusinessDays(),
                'sik_upload_deadline_business_days' => SystemSetting::getOrgSikDeadlineBusinessDays(),
                'updated_at' => $latest?->updated_at?->toIso8601String(),
                'updated_by' => $latest?->updatedBy ? [
                    'id' => $latest->updatedBy->id,
                    'name' => $latest->updatedBy->name,
                ] : null,
            ],
        ]);
    }

    public function update(UpdateRoomLoanSettingsRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $userId = $request->user()->id;

        SystemSetting::setOrgAdminReviewDeadlineBusinessDays(
            (int) $validated['admin_review_deadline_business_days'],
            $userId,
        );
        SystemSetting::setOrgRevisionDeadlineBusinessDays(
            (int) $validated['revision_deadline_business_days'],
            $userId,
        );
        $sikSetting = SystemSetting::setOrgSikDeadlineBusinessDays(
            (int) $validated['sik_upload_deadline_business_days'],
            $userId,
        )->load('updatedBy:id,name');

        return response()->json([
            'data' => [
                'admin_review_deadline_business_days' => SystemSetting::getOrgAdminReviewDeadlineBusinessDays(),
                'revision_deadline_business_days' => SystemSetting::getOrgRevisionDeadlineBusinessDays(),
                'sik_upload_deadline_business_days' => SystemSetting::getOrgSikDeadlineBusinessDays(),
                'updated_at' => $sikSetting->updated_at?->toIso8601String(),
                'updated_by' => $sikSetting->updatedBy ? [
                    'id' => $sikSetting->updatedBy->id,
                    'name' => $sikSetting->updatedBy->name,
                ] : null,
            ],
        ]);
    }
}
