<?php

use App\Modules\Ruangan\Http\Controllers\RuanganController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'active.account'])->get('/ruangan', [RuanganController::class, 'index'])->name('ruangan.index');
