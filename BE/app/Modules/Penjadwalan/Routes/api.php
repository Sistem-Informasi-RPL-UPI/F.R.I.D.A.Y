<?php

use App\Modules\Penjadwalan\Http\Controllers\PenjadwalanController;
use Illuminate\Support\Facades\Route;

Route::get('/public/jadwal', [PenjadwalanController::class, 'showPublicJadwal'])->name('jadwal.public.show');

Route::middleware(['auth:sanctum', 'active.account'])->group(function (): void {
    Route::get('/jadwal', [PenjadwalanController::class, 'showJadwal'])->name('jadwal.show');
    Route::get('/pengaturan-waktu', [PenjadwalanController::class, 'showPengaturanWaktu'])->name('pengaturan-waktu.show');
    Route::middleware('role:super_admin,akademik')->group(function (): void {
        Route::post('/jadwal/sync', [PenjadwalanController::class, 'sync'])->name('jadwal.sync');
        Route::post('/jadwal/generate', [PenjadwalanController::class, 'generate'])->name('jadwal.generate');
        Route::post('/jadwal/swap', [PenjadwalanController::class, 'swap'])->name('jadwal.swap');
        Route::put('/mata-kuliah/{id}/jadwal', [PenjadwalanController::class, 'updateCourseSchedule'])
            ->whereNumber('id')
            ->name('mata-kuliah.jadwal.update');
        Route::put('/pengaturan-waktu', [PenjadwalanController::class, 'updatePengaturanWaktu'])->name('pengaturan-waktu.update');
    });
});
