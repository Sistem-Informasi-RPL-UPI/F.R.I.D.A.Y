<?php

use App\Http\Middleware\EnsureAdminRole;
use App\Modules\ScheduleChanges\Http\Controllers\PjAssignmentController;
use App\Modules\ScheduleChanges\Http\Controllers\RoomAvailabilityController;
use App\Modules\ScheduleChanges\Http\Controllers\ScheduleChangeController;
use App\Modules\ScheduleChanges\Http\Controllers\ScheduleChangeSettingsController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'role:student'])
    ->prefix('pj')
    ->name('pj.')
    ->group(function (): void {
        Route::post('/claim-token', [PjAssignmentController::class, 'claimToken'])
            ->middleware(['active.account', 'throttle:6,1'])->name('claim-token');
        Route::get('/claimed-course-schedule', [PjAssignmentController::class, 'claimedCourseSchedule'])
            ->middleware('active.account')->name('claimed-course-schedule');
        Route::get('/requirements', [PjAssignmentController::class, 'requirements'])->name('requirements.index');
        Route::get('/assignment', [PjAssignmentController::class, 'current'])->name('assignment.current');
        Route::post('/assignments', [PjAssignmentController::class, 'store'])->name('assignments.store');
        Route::delete('/assignments/{pjAssignment}', [PjAssignmentController::class, 'releaseOwn'])
            ->middleware('active.account')->name('assignments.release');
        Route::get('/my-schedules', [RoomAvailabilityController::class, 'mySchedules'])->name('my-schedules.index');

        Route::get('/schedule-changes', [ScheduleChangeController::class, 'pjIndex'])->name('schedule-changes.index');
        Route::post('/schedule-changes', [ScheduleChangeController::class, 'store'])->name('schedule-changes.store');
        Route::post('/schedule-changes/merge', [ScheduleChangeController::class, 'storeMerge'])->name('schedule-changes.merge');
        Route::post('/schedule-changes/{scheduleChange}/cancel', [ScheduleChangeController::class, 'cancel'])->name('schedule-changes.cancel');

        Route::get('/merge-requests', [ScheduleChangeController::class, 'mergeRequests'])->name('merge-requests.index');
        Route::post('/merge-requests/{scheduleChange}/respond', [ScheduleChangeController::class, 'respondMerge'])->name('merge-requests.respond');
    });

Route::middleware('auth')
    ->get('/rooms/{room}/availability', [RoomAvailabilityController::class, 'show'])
    ->name('rooms.availability');

Route::middleware('auth')
    ->get('/schedule-changes/{scheduleChange}/confirmation-proof', [ScheduleChangeController::class, 'downloadConfirmationProof'])
    ->name('schedule-changes.confirmation-proof');

Route::middleware(['auth', EnsureAdminRole::class])
    ->prefix('admin')
    ->name('admin.')
    ->group(function (): void {
        Route::get('/pj-assignments', [PjAssignmentController::class, 'adminIndex'])->name('pj-assignments.index');
        Route::post('/pj-assignments/{pjAssignment}/review', [PjAssignmentController::class, 'review'])->name('pj-assignments.review');
        Route::delete('/pj-assignments/{pjAssignment}', [PjAssignmentController::class, 'release'])
            ->middleware(['active.account', 'role:super_admin,akademik'])->name('pj-assignments.release');

        Route::get('/schedule-changes', [ScheduleChangeController::class, 'adminIndex'])->name('schedule-changes.index');
        Route::post('/schedule-changes/{scheduleChange}/review', [ScheduleChangeController::class, 'review'])->name('schedule-changes.review');

        Route::get('/settings/schedule-changes', [ScheduleChangeSettingsController::class, 'show'])->name('settings.schedule-changes.show');
        Route::patch('/settings/schedule-changes', [ScheduleChangeSettingsController::class, 'update'])->name('settings.schedule-changes.update');
    });
