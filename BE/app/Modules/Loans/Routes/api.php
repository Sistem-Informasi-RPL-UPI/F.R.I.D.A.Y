<?php

use App\Http\Middleware\EnsureAdminRole;
use App\Modules\Loans\Http\Controllers\AdminRoomLoanController;
use App\Modules\Loans\Http\Controllers\ItemLoanController;
use App\Modules\Loans\Http\Controllers\OrganizationRoomLoanController;
use App\Modules\Loans\Http\Controllers\RoomLoanController;
use App\Modules\Loans\Http\Controllers\RoomLoanDocumentController;
use App\Modules\Loans\Http\Controllers\RoomLoanSettingsController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'active.account'])->prefix('loans')->name('loans.')->group(function (): void {
    Route::middleware('role:student,organization,pj_mata_kuliah,organisasi,super_admin,sarpras,admin')->group(function (): void {
        Route::get('/rooms', [RoomLoanController::class, 'index'])->name('rooms.index');
        Route::post('/rooms', [RoomLoanController::class, 'store'])->middleware('role:student,organization,pj_mata_kuliah,organisasi')->name('rooms.store');
        Route::post('/rooms/{roomLoan}/cancel', [RoomLoanController::class, 'cancel'])->name('rooms.cancel');

        Route::get('/items', [ItemLoanController::class, 'index'])->name('items.index');
        Route::post('/items', [ItemLoanController::class, 'store'])->middleware('role:student,organization,pj_mata_kuliah,organisasi')->name('items.store');
    });

    Route::middleware('role:super_admin,sarpras,admin')->group(function (): void {
        Route::post('/rooms/{roomLoan}/review', [RoomLoanController::class, 'review'])->name('rooms.review');
        Route::post('/items/{itemLoan}/review', [ItemLoanController::class, 'review'])->name('items.review');
        Route::post('/items/{itemLoan}/return', [ItemLoanController::class, 'markReturned'])->name('items.return');
    });
});

Route::middleware(['auth', 'role:organisasi'])
    ->prefix('organisasi')
    ->name('organisasi.')
    ->group(function (): void {
        Route::get('/room-loans', [OrganizationRoomLoanController::class, 'index'])->name('room-loans.index');
        Route::get('/room-loans/{roomLoan}', [OrganizationRoomLoanController::class, 'show'])->name('room-loans.show');
        Route::post('/room-loans', [OrganizationRoomLoanController::class, 'store'])->name('room-loans.store');
        Route::post('/room-loans/{roomLoan}/revise', [OrganizationRoomLoanController::class, 'revise'])->name('room-loans.revise');
        Route::post('/room-loans/{roomLoan}/sik', [OrganizationRoomLoanController::class, 'submitSik'])->name('room-loans.sik');
        Route::post('/room-loans/{roomLoan}/cancel', [OrganizationRoomLoanController::class, 'cancel'])->name('room-loans.cancel');
    });

Route::middleware(['auth', EnsureAdminRole::class])
    ->prefix('admin')
    ->name('admin.')
    ->group(function (): void {
        Route::get('/room-loans', [AdminRoomLoanController::class, 'index'])->name('room-loans.index');
        Route::get('/room-loans/{roomLoan}', [AdminRoomLoanController::class, 'show'])->name('room-loans.show');
        Route::post('/room-loans/{roomLoan}/verify-initial', [AdminRoomLoanController::class, 'verifyInitial'])->name('room-loans.verify-initial');
        Route::post('/room-loans/{roomLoan}/verify-sik', [AdminRoomLoanController::class, 'verifySik'])->name('room-loans.verify-sik');
        Route::post('/room-loans/{roomLoan}/documents/final', [AdminRoomLoanController::class, 'uploadFinalDocument'])->name('room-loans.documents.final');

        Route::get('/settings/room-loans', [RoomLoanSettingsController::class, 'show'])->name('settings.room-loans.show');
        Route::patch('/settings/room-loans', [RoomLoanSettingsController::class, 'update'])->name('settings.room-loans.update');
    });

Route::middleware('auth')
    ->get('/room-loan-documents/{document}/download', [RoomLoanDocumentController::class, 'download'])
    ->name('room-loan-documents.download');
