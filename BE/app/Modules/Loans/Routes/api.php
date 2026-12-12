<?php

use App\Modules\Loans\Http\Controllers\AdminRoomLoanController;
use App\Modules\Loans\Http\Controllers\ItemLoanController;
use App\Modules\Loans\Http\Controllers\OrganizationRoomLoanController;
use App\Modules\Loans\Http\Controllers\RoomLoanController;
use App\Modules\Loans\Http\Controllers\RoomLoanDocumentController;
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

Route::middleware(['auth:sanctum', 'active.account', 'role:organisasi,organization'])
    ->prefix('organisasi')
    ->name('organisasi.')
    ->group(function (): void {
        Route::get('/calendar', [OrganizationRoomLoanController::class, 'calendar'])->name('calendar');
        Route::get('/room-loans', [OrganizationRoomLoanController::class, 'index'])->name('room-loans.index');
        Route::get('/room-loans/{roomLoan}', [OrganizationRoomLoanController::class, 'show'])->name('room-loans.show');
        Route::post('/room-loans', [OrganizationRoomLoanController::class, 'store'])->name('room-loans.store');
        Route::post('/room-loans/{roomLoan}/final-document', [OrganizationRoomLoanController::class, 'uploadFinalDocument'])->name('room-loans.final-document');
        Route::post('/room-loans/{roomLoan}/return-items', [OrganizationRoomLoanController::class, 'confirmItemsReturn'])->name('room-loans.return-items');
        Route::post('/room-loans/{roomLoan}/cancel', [OrganizationRoomLoanController::class, 'cancel'])->name('room-loans.cancel');
    });

Route::middleware(['auth:sanctum', 'active.account'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function (): void {
        Route::middleware('role:super_admin,admin,sarpras,arsip')->group(function (): void {
            Route::get('/room-loans', [AdminRoomLoanController::class, 'index'])->name('room-loans.index');
            Route::get('/room-loans/{roomLoan}', [AdminRoomLoanController::class, 'show'])->name('room-loans.show');
        });

        Route::middleware('role:super_admin,admin,arsip')->group(function (): void {
            Route::post('/room-loans/{roomLoan}/verify-archive', [AdminRoomLoanController::class, 'verifyArchive'])->name('room-loans.verify-archive');
        });
    });

Route::middleware(['auth:sanctum', 'active.account'])
    ->get('/room-loan-documents/{document}/download', [RoomLoanDocumentController::class, 'download'])
    ->name('room-loan-documents.download');
